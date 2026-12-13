-- RapiKu v1.0 (APPLAPUKM) — Relational Schema (Cloudflare D1 / SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'business_owner',
  privacy_consent_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  business_type TEXT NOT NULL CHECK (business_type IN ('dagang', 'jasa', 'produksi')),
  start_date TEXT NOT NULL,
  address TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  opening_balance_verified INTEGER NOT NULL DEFAULT 0,
  opening_balance_skipped INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS business_members (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('business_owner', 'business_staff', 'trainer', 'training_participant', 'system_admin')),
  created_at TEXT NOT NULL,
  UNIQUE (business_id, user_id),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS accounting_policies (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL UNIQUE,
  basis TEXT NOT NULL DEFAULT 'accrual',
  inventory_method TEXT NOT NULL DEFAULT 'moving_weighted_average',
  depreciation_method TEXT NOT NULL DEFAULT 'straight_line_no_residual',
  currency TEXT NOT NULL DEFAULT 'IDR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS financial_periods (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'reopened')),
  closed_at TEXT,
  closed_by TEXT,
  notes TEXT,
  UNIQUE (business_id, period_key),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chart_of_accounts (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  normal_balance TEXT NOT NULL CHECK (normal_balance IN ('debit', 'credit')),
  is_cash_account INTEGER NOT NULL DEFAULT 0,
  is_contra_asset INTEGER NOT NULL DEFAULT 0,
  is_contra_equity INTEGER NOT NULL DEFAULT 0,
  is_contra_revenue INTEGER NOT NULL DEFAULT 0,
  system_locked INTEGER NOT NULL DEFAULT 1,
  UNIQUE (business_id, code),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS financial_accounts (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  account_code TEXT NOT NULL,
  label TEXT NOT NULL,
  provider TEXT DEFAULT '',
  UNIQUE (business_id, account_code),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS opening_balances (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL UNIQUE,
  cash INTEGER NOT NULL DEFAULT 0,
  bank INTEGER NOT NULL DEFAULT 0,
  ewallet INTEGER NOT NULL DEFAULT 0,
  inventory INTEGER NOT NULL DEFAULT 0,
  receivables INTEGER NOT NULL DEFAULT 0,
  payables INTEGER NOT NULL DEFAULT 0,
  fixed_assets INTEGER NOT NULL DEFAULT 0,
  accumulated_depreciation INTEGER NOT NULL DEFAULT 0,
  equity INTEGER NOT NULL DEFAULT 0,
  skipped INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'barang_dagang',
  stock_qty INTEGER NOT NULL DEFAULT 0,
  average_cost INTEGER NOT NULL DEFAULT 0,
  total_value INTEGER NOT NULL DEFAULT 0,
  selling_price INTEGER NOT NULL DEFAULT 0,
  min_stock INTEGER NOT NULL DEFAULT 0,
  UNIQUE (business_id, sku),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('customer', 'supplier')),
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  reference_no TEXT NOT NULL,
  date TEXT NOT NULL,
  period_key TEXT NOT NULL,
  category TEXT NOT NULL,
  amount INTEGER NOT NULL,
  payment_account_code TEXT,
  target_account_code TEXT,
  payment_status TEXT NOT NULL,
  expense_account_code TEXT,
  contact_id TEXT,
  contact_name TEXT,
  due_date TEXT,
  related_debt_id TEXT,
  asset_id TEXT,
  asset_name TEXT,
  asset_useful_life_months INTEGER,
  adjustment_debit_code TEXT,
  adjustment_credit_code TEXT,
  notes TEXT NOT NULL DEFAULT '',
  attachment_name TEXT,
  attachment_url TEXT,
  is_reversal_of TEXT,
  status TEXT NOT NULL DEFAULT 'posted',
  created_by TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transaction_lines (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  product_id TEXT,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price INTEGER NOT NULL,
  subtotal INTEGER NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  date TEXT NOT NULL,
  period_key TEXT NOT NULL,
  reference_no TEXT NOT NULL,
  description TEXT NOT NULL,
  entry_type TEXT NOT NULL,
  total_debit INTEGER NOT NULL,
  total_credit INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS journal_lines (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  journal_entry_id TEXT NOT NULL,
  account_code TEXT NOT NULL,
  account_name TEXT NOT NULL,
  debit INTEGER NOT NULL,
  credit INTEGER NOT NULL,
  description TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  qty_delta INTEGER NOT NULL,
  unit_cost INTEGER NOT NULL,
  total_cost INTEGER NOT NULL,
  balance_qty INTEGER NOT NULL,
  balance_value INTEGER NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS receivables (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  reference_no TEXT NOT NULL,
  contact_id TEXT,
  contact_name TEXT NOT NULL,
  date TEXT NOT NULL,
  due_date TEXT,
  total_amount INTEGER NOT NULL,
  paid_amount INTEGER NOT NULL DEFAULT 0,
  remaining_amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payables (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  reference_no TEXT NOT NULL,
  contact_id TEXT,
  contact_name TEXT NOT NULL,
  date TEXT NOT NULL,
  due_date TEXT,
  total_amount INTEGER NOT NULL,
  paid_amount INTEGER NOT NULL DEFAULT 0,
  remaining_amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  debt_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('receivable', 'payable')),
  transaction_id TEXT NOT NULL,
  date TEXT NOT NULL,
  amount INTEGER NOT NULL,
  account_code TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS fixed_assets (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  name TEXT NOT NULL,
  acquisition_date TEXT NOT NULL,
  ready_date TEXT NOT NULL,
  acquisition_cost INTEGER NOT NULL,
  useful_life_months INTEGER NOT NULL,
  depreciation_method TEXT NOT NULL,
  accumulated_depreciation INTEGER NOT NULL DEFAULT 0,
  book_value INTEGER NOT NULL,
  status TEXT NOT NULL,
  disposed_date TEXT,
  last_depreciated_period TEXT,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS depreciation_entries (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  amount INTEGER NOT NULL,
  transaction_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (business_id, asset_id, period_key),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS period_closings (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  checklist_json TEXT NOT NULL,
  closed_by TEXT NOT NULL,
  closed_at TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS training_cases (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS training_progress (
  id TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL,
  module_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  quiz_score INTEGER NOT NULL DEFAULT 0,
  shared_with_trainer INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (participant_id, module_id)
);

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tx_business_date ON transactions(business_id, date);
CREATE INDEX IF NOT EXISTS idx_je_business_period ON journal_entries(business_id, period_key);
CREATE INDEX IF NOT EXISTS idx_jl_entry ON journal_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_products_business ON products(business_id);
CREATE INDEX IF NOT EXISTS idx_receivables_business ON receivables(business_id, status);
CREATE INDEX IF NOT EXISTS idx_payables_business ON payables(business_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_business ON audit_logs(business_id, created_at);
