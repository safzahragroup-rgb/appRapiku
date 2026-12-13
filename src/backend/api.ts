import crypto from 'node:crypto';
import { Hono } from 'hono';
import {
  AccountingError,
  applyOpeningBalance,
  closePeriod,
  postTransaction,
  reopenPeriod,
  reverseTransaction,
  runMonthlyDepreciation,
} from '../accounting/engine.ts';
import type {
  BusinessType,
  OpeningBalanceInput,
  Product,
  TransactionInput,
  UserRole,
} from '../accounting/types.ts';
import type { SqlExecutor } from './db.ts';
import {
  initializeBusinessTables,
  loadBusinessDataset,
  persistDatasetSnapshot,
  writeAuditLog,
} from './repository.ts';
import {
  checkRateLimit,
  generateToken,
  hashPassword,
  hashToken,
  isValidEmail,
  sanitizeEmail,
  verifyPassword,
} from './security.ts';

export interface AttachmentStore {
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<{ data: Uint8Array; contentType: string } | null>;
}

interface AuthSession {
  userId: string;
  email: string;
  fullName: string;
  businessId: string;
  role: UserRole;
}

export function createRapiKuApi(
  getDb: () => SqlExecutor,
  getAttachments?: () => AttachmentStore
) {
  const app = new Hono();

  async function requireAuth(authHeader: string | undefined): Promise<AuthSession | null> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;

    const db = getDb();
    const tokenHash = hashToken(token);
    const now = new Date().toISOString();

    const row = await db.first<Record<string, unknown>>(
      `SELECT s.user_id, s.expires_at, u.email, u.full_name, bm.business_id, bm.role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN business_members bm ON bm.user_id = u.id
       WHERE s.token_hash = ? AND s.expires_at > ?
       LIMIT 1`,
      [tokenHash, now]
    );
    if (!row) return null;

    return {
      userId: String(row.user_id),
      email: String(row.email),
      fullName: String(row.full_name),
      businessId: String(row.business_id),
      role: String(row.role) as UserRole,
    };
  }

  app.get('/api/health', async (c) => {
    return c.json({ ok: true, service: 'rapiku-api', timezone: 'Asia/Jakarta' });
  });

  app.post('/api/auth/register', async (c) => {
    const ip = c.req.header('x-forwarded-for') ?? 'local';
    if (!checkRateLimit(`reg:${ip}`, 15, 60_000)) {
      return c.json({ error: 'Terlalu banyak percobaan pendaftaran. Coba lagi sebentar.' }, 429);
    }

    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return c.json({ error: 'Payload tidak valid.' }, 400);

    const email = sanitizeEmail(String(body.email ?? ''));
    const fullName = String(body.fullName ?? '').trim();
    const password = String(body.password ?? '');
    const businessName = String(body.businessName ?? '').trim();
    const businessType = String(body.businessType ?? 'dagang') as BusinessType;
    const startDate = String(body.startDate ?? new Date().toISOString().slice(0, 10));
    const privacyConsent = Boolean(body.privacyConsent);

    if (!isValidEmail(email)) return c.json({ error: 'Format email tidak valid.' }, 400);
    if (fullName.length < 2) return c.json({ error: 'Nama lengkap minimal 2 karakter.' }, 400);
    if (password.length < 8) return c.json({ error: 'Kata sandi minimal 8 karakter.' }, 400);
    if (businessName.length < 2) return c.json({ error: 'Nama usaha wajib diisi.' }, 400);
    if (!['dagang', 'jasa', 'produksi'].includes(businessType)) {
      return c.json({ error: 'Jenis usaha tidak valid.' }, 400);
    }
    if (!privacyConsent) {
      return c.json({ error: 'Persetujuan privasi data wajib dicentang.' }, 400);
    }

    const db = getDb();
    const existing = await db.first(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existing) {
      return c.json({ error: 'Email sudah terdaftar. Silakan masuk dengan akun Anda.' }, 409);
    }

    const userId = `usr_${crypto.randomUUID()}`;
    const businessId = `biz_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const token = generateToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

    await db.transaction(async () => {
      await db.run(
        `INSERT INTO users (id, email, full_name, password_hash, role, privacy_consent_at, created_at)
         VALUES (?, ?, ?, ?, 'business_owner', ?, ?)`,
        [userId, email, fullName, hashPassword(password), now, now]
      );

      await initializeBusinessTables(
        db,
        {
          id: businessId,
          name: businessName,
          ownerName: fullName,
          businessType,
          startDate,
          mode: 'usaha',
          openingBalanceVerified: false,
          openingBalanceSkipped: true,
          inventoryMethod: 'moving_weighted_average',
          depreciationMethod: 'straight_line_no_residual',
          basis: 'accrual',
        },
        userId
      );

      await db.run(
        `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`,
        [`ses_${crypto.randomUUID()}`, userId, tokenHash, expiresAt, now]
      );
    });

    await writeAuditLog(db, businessId, userId, 'REGISTER', 'user', userId, { businessName });

    return c.json({
      token,
      user: { id: userId, email, fullName, role: 'business_owner', businessId },
    });
  });

  app.post('/api/auth/login', async (c) => {
    const ip = c.req.header('x-forwarded-for') ?? 'local';
    if (!checkRateLimit(`login:${ip}`, 20, 60_000)) {
      return c.json({ error: 'Terlalu banyak percobaan login. Tunggu 1 menit.' }, 429);
    }

    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return c.json({ error: 'Payload tidak valid.' }, 400);

    const email = sanitizeEmail(String(body.email ?? ''));
    const password = String(body.password ?? '');
    if (!email || !password) {
      return c.json({ error: 'Email dan kata sandi wajib diisi.' }, 400);
    }

    const db = getDb();
    const row = await db.first<Record<string, unknown>>(
      `SELECT u.id, u.email, u.full_name, u.password_hash, bm.business_id, bm.role
       FROM users u
       JOIN business_members bm ON bm.user_id = u.id
       WHERE u.email = ?
       LIMIT 1`,
      [email]
    );
    if (!row || !verifyPassword(password, String(row.password_hash))) {
      return c.json({ error: 'Email atau kata sandi salah.' }, 401);
    }

    const token = generateToken();
    const tokenHash = hashToken(token);
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

    await db.run(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`,
      [`ses_${crypto.randomUUID()}`, String(row.id), tokenHash, expiresAt, now]
    );

    return c.json({
      token,
      user: {
        id: String(row.id),
        email: String(row.email),
        fullName: String(row.full_name),
        role: String(row.role),
        businessId: String(row.business_id),
      },
    });
  });

  app.post('/api/auth/logout', async (c) => {
    const authHeader = c.req.header('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const tokenHash = hashToken(authHeader.slice(7).trim());
      await getDb().run(`DELETE FROM sessions WHERE token_hash = ?`, [tokenHash]);
    }
    return c.json({ ok: true });
  });

  app.get('/api/auth/me', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Belum masuk.' }, 401);
    return c.json({ user: session });
  });

  app.delete('/api/auth/account', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);
    if (session.role !== 'business_owner') {
      return c.json({ error: 'Hanya pemilik usaha yang dapat menghapus akun dan data usaha.' }, 403);
    }

    const db = getDb();
    await db.transaction(async () => {
      await db.run(`DELETE FROM businesses WHERE id = ?`, [session.businessId]);
      await db.run(`DELETE FROM users WHERE id = ?`, [session.userId]);
    });
    return c.json({ ok: true });
  });

  app.get('/api/business/dataset', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak. Silakan masuk terlebih dahulu.' }, 401);

    const dataset = await loadBusinessDataset(getDb(), session.businessId);
    if (!dataset) return c.json({ error: 'Data usaha tidak ditemukan.' }, 404);
    return c.json({ dataset });
  });

  app.put('/api/business/profile', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);
    if (session.role !== 'business_owner') return c.json({ error: 'Hanya pemilik usaha.' }, 403);

    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return c.json({ error: 'Payload tidak valid.' }, 400);

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    dataset.business.name = String(body.name ?? dataset.business.name).trim();
    dataset.business.ownerName = String(body.ownerName ?? dataset.business.ownerName).trim();
    if (body.businessType && ['dagang', 'jasa', 'produksi'].includes(String(body.businessType))) {
      dataset.business.businessType = String(body.businessType) as BusinessType;
    }
    dataset.business.address = String(body.address ?? dataset.business.address ?? '').trim();
    dataset.business.phone = String(body.phone ?? dataset.business.phone ?? '').trim();

    await persistDatasetSnapshot(db, dataset);
    await writeAuditLog(db, session.businessId, session.userId, 'UPDATE_PROFILE', 'business', session.businessId, {
      name: dataset.business.name,
    });
    return c.json({ dataset });
  });

  app.post('/api/business/opening-balance', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const body = (await c.req.json().catch(() => null)) as OpeningBalanceInput | null;
    if (!body) return c.json({ error: 'Payload tidak valid.' }, 400);

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    try {
      const updated = applyOpeningBalance(dataset, body, dataset.business.startDate);
      await persistDatasetSnapshot(db, updated);
      await writeAuditLog(db, session.businessId, session.userId, 'SET_OPENING_BALANCE', 'opening_balance', session.businessId, {
        verified: body.verified,
      });
      return c.json({ dataset: updated });
    } catch (err) {
      const msg = err instanceof AccountingError ? err.message : 'Gagal menyimpan saldo awal.';
      return c.json({ error: msg }, 400);
    }
  });

  app.post('/api/business/transactions', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const body = (await c.req.json().catch(() => null)) as Omit<TransactionInput, 'businessId'> | null;
    if (!body) return c.json({ error: 'Payload tidak valid.' }, 400);

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    try {
      const updated = postTransaction(dataset, {
        ...body,
        businessId: session.businessId,
        createdBy: session.userId,
      });
      await persistDatasetSnapshot(db, updated);
      await writeAuditLog(db, session.businessId, session.userId, 'POST_TRANSACTION', 'transaction', body.id, {
        category: body.category,
        amount: body.amount,
      });
      return c.json({ dataset: updated });
    } catch (err) {
      const msg = err instanceof AccountingError ? err.message : 'Gagal mencatat transaksi.';
      return c.json({ error: msg }, 400);
    }
  });

  app.post('/api/business/transactions/:id/reverse', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const txId = c.req.param('id');
    const body = (await c.req.json().catch(() => ({}))) as { reason?: string };

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    try {
      const updated = reverseTransaction(dataset, txId, body.reason || 'Pembatalan transaksi');
      await persistDatasetSnapshot(db, updated);
      await writeAuditLog(db, session.businessId, session.userId, 'REVERSE_TRANSACTION', 'transaction', txId, {
        reason: body.reason,
      });
      return c.json({ dataset: updated });
    } catch (err) {
      const msg = err instanceof AccountingError ? err.message : 'Gagal membalik transaksi.';
      return c.json({ error: msg }, 400);
    }
  });

  app.post('/api/business/products', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const body = (await c.req.json().catch(() => null)) as Omit<Product, 'businessId'> | null;
    if (!body || !body.name?.trim()) return c.json({ error: 'Nama barang wajib diisi.' }, 400);

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    const product: Product = {
      ...body,
      id: body.id || `prod_${crypto.randomUUID()}`,
      businessId: session.businessId,
      sku: body.sku?.trim() || `SKU-${Date.now().toString().slice(-5)}`,
      name: body.name.trim(),
      unit: body.unit?.trim() || 'pcs',
      stockQty: Math.max(0, Math.round(body.stockQty || 0)),
      averageCost: Math.max(0, Math.round(body.averageCost || 0)),
      totalValue: Math.max(0, Math.round(body.totalValue || 0)),
      sellingPrice: Math.max(0, Math.round(body.sellingPrice || 0)),
      minStock: Math.max(0, Math.round(body.minStock || 0)),
    };

    const existingIdx = dataset.products.findIndex((p) => p.id === product.id);
    if (existingIdx >= 0) {
      dataset.products[existingIdx] = product;
    } else {
      dataset.products.push(product);
    }

    await persistDatasetSnapshot(db, dataset);
    return c.json({ dataset });
  });

  app.post('/api/business/contacts', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const body = (await c.req.json().catch(() => null)) as {
      type: 'customer' | 'supplier';
      name: string;
      phone?: string;
      address?: string;
    } | null;
    if (!body || !body.name?.trim()) return c.json({ error: 'Nama kontak wajib diisi.' }, 400);

    const db = getDb();
    const id = `cnt_${crypto.randomUUID()}`;
    await db.run(
      `INSERT INTO contacts (id, business_id, type, name, phone, address) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, session.businessId, body.type, body.name.trim(), body.phone ?? '', body.address ?? '']
    );
    const dataset = await loadBusinessDataset(db, session.businessId);
    return c.json({ dataset });
  });

  app.post('/api/business/depreciation', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const body = (await c.req.json().catch(() => null)) as { periodKey: string; date: string } | null;
    if (!body?.periodKey || !body?.date) return c.json({ error: 'Periode dan tanggal wajib diisi.' }, 400);

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    try {
      const { dataset: updated, processedCount } = runMonthlyDepreciation(
        dataset,
        body.periodKey,
        body.date
      );
      await persistDatasetSnapshot(db, updated);
      await writeAuditLog(db, session.businessId, session.userId, 'RUN_DEPRECIATION', 'period', body.periodKey, {
        processedCount,
      });
      return c.json({ dataset: updated, processedCount });
    } catch (err) {
      const msg = err instanceof AccountingError ? err.message : 'Gagal menjalankan penyusutan.';
      return c.json({ error: msg }, 400);
    }
  });

  app.post('/api/business/periods/:periodKey/close', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const periodKey = c.req.param('periodKey');
    const body = (await c.req.json().catch(() => ({}))) as { checklist?: string[] };

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    try {
      const updated = closePeriod(dataset, periodKey, session.fullName, body.checklist ?? []);
      await persistDatasetSnapshot(db, updated);
      await db.run(
        `INSERT INTO period_closings (id, business_id, period_key, checklist_json, closed_by, closed_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `pc_${crypto.randomUUID()}`,
          session.businessId,
          periodKey,
          JSON.stringify(body.checklist ?? []),
          session.userId,
          new Date().toISOString(),
        ]
      );
      await writeAuditLog(db, session.businessId, session.userId, 'CLOSE_PERIOD', 'period', periodKey, {
        checklistCount: body.checklist?.length ?? 0,
      });
      return c.json({ dataset: updated });
    } catch (err) {
      const msg = err instanceof AccountingError ? err.message : 'Gagal menutup buku.';
      return c.json({ error: msg }, 400);
    }
  });

  app.post('/api/business/periods/:periodKey/reopen', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);
    if (session.role !== 'business_owner' && session.role !== 'system_admin') {
      return c.json({ error: 'Hanya pemilik usaha yang berwenang membuka kembali periode.' }, 403);
    }

    const periodKey = c.req.param('periodKey');
    const body = (await c.req.json().catch(() => ({}))) as { reason?: string };
    if (!body.reason?.trim()) return c.json({ error: 'Alasan pembukaan periode wajib diisi.' }, 400);

    const db = getDb();
    const dataset = await loadBusinessDataset(db, session.businessId);
    if (!dataset) return c.json({ error: 'Usaha tidak ditemukan.' }, 404);

    const updated = reopenPeriod(dataset, periodKey, body.reason.trim());
    await persistDatasetSnapshot(db, updated);
    await writeAuditLog(db, session.businessId, session.userId, 'REOPEN_PERIOD', 'period', periodKey, {
      reason: body.reason.trim(),
    });
    return c.json({ dataset: updated });
  });

  app.get('/api/business/export', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);

    const dataset = await loadBusinessDataset(getDb(), session.businessId);
    if (!dataset) return c.json({ error: 'Data tidak ditemukan.' }, 404);

    const auditLogs = await getDb().all(
      `SELECT * FROM audit_logs WHERE business_id = ? ORDER BY created_at DESC LIMIT 200`,
      [session.businessId]
    );
    return c.json({ exportedAt: new Date().toISOString(), dataset, auditLogs });
  });

  app.post('/api/business/restore', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);
    if (session.role !== 'business_owner') return c.json({ error: 'Hanya pemilik usaha.' }, 403);

    const body = (await c.req.json().catch(() => null)) as { dataset?: Record<string, unknown> } | null;
    if (!body?.dataset) return c.json({ error: 'Format cadangan tidak valid.' }, 400);

    const incoming = body.dataset as unknown as Awaited<ReturnType<typeof loadBusinessDataset>>;
    if (!incoming || !incoming.business) return c.json({ error: 'Data usaha tidak valid.' }, 400);

    // Enforce strict tenant isolation: overwrite businessId to authenticated owner's businessId
    incoming.business.id = session.businessId;
    incoming.business.mode = 'usaha';
    const db = getDb();
    await persistDatasetSnapshot(db, incoming);
    await writeAuditLog(db, session.businessId, session.userId, 'RESTORE_BACKUP', 'business', session.businessId, {});
    const dataset = await loadBusinessDataset(db, session.businessId);
    return c.json({ dataset });
  });

  app.get('/api/business/audit-logs', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);
    const logs = await getDb().all(
      `SELECT * FROM audit_logs WHERE business_id = ? ORDER BY created_at DESC LIMIT 100`,
      [session.businessId]
    );
    return c.json({ logs });
  });

  app.post('/api/attachments', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);
    if (!getAttachments) return c.json({ error: 'Penyimpanan lampiran belum dikonfigurasi.' }, 501);

    const body = (await c.req.json().catch(() => null)) as {
      fileName?: string;
      mimeType?: string;
      base64?: string;
    } | null;
    if (!body?.fileName || !body?.base64) return c.json({ error: 'Berkas tidak lengkap.' }, 400);

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    const mimeType = body.mimeType || 'application/octet-stream';
    if (!allowedTypes.includes(mimeType)) {
      return c.json({ error: 'Tipe berkas harus PNG, JPG, WEBP, atau PDF.' }, 400);
    }

    const bytes = Uint8Array.from(Buffer.from(body.base64, 'base64'));
    if (bytes.byteLength > 2 * 1024 * 1024) {
      return c.json({ error: 'Ukuran berkas maksimal 2 MB.' }, 400);
    }

    const id = `att_${crypto.randomUUID()}`;
    const safeName = body.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `${session.businessId}/${id}_${safeName}`;
    await getAttachments().put(storageKey, bytes, mimeType);

    await getDb().run(
      `INSERT INTO attachments (id, business_id, file_name, mime_type, size_bytes, storage_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, session.businessId, safeName, mimeType, bytes.byteLength, storageKey, new Date().toISOString()]
    );

    return c.json({ id, fileName: safeName, url: `/api/attachments/${id}` });
  });

  app.get('/api/attachments/:id', async (c) => {
    const session = await requireAuth(c.req.header('authorization'));
    if (!session) return c.json({ error: 'Akses ditolak.' }, 401);
    if (!getAttachments) return c.json({ error: 'Penyimpanan tidak tersedia.' }, 501);

    const id = c.req.param('id');
    const row = await getDb().first<Record<string, unknown>>(
      `SELECT * FROM attachments WHERE id = ? AND business_id = ?`,
      [id, session.businessId]
    );
    if (!row) return c.json({ error: 'Lampiran tidak ditemukan.' }, 404);

    const obj = await getAttachments().get(String(row.storage_key));
    if (!obj) return c.json({ error: 'File tidak ditemukan.' }, 404);

    return new Response(new Blob([new Uint8Array(obj.data)], { type: obj.contentType }), {
      headers: {
        'Content-Type': obj.contentType,
        'Content-Disposition': `inline; filename="${String(row.file_name)}"`,
      },
    });
  });

  return app;
}
