const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const initSqlJs = require('sql.js');

const SCRYPT_KEYLEN = 64;

const DEFAULT_PAYMENT_METHODS = [
  { id: 'cash', name: 'Готівка', icon: 'banknote', color: '#10B981', enabled: true },
  { id: 'card', name: 'Картка (термінал)', icon: 'credit-card', color: '#2563EB', enabled: true },
  { id: 'iban', name: 'Оплата на рахунок ФОП (IBAN)', icon: 'landmark', color: '#6366F1', enabled: true },
  { id: 'credit', name: 'Кредит / Оплата частинами', icon: 'calendar-clock', color: '#F59E0B', enabled: true },
  { id: 'certificate', name: 'Подарунковий сертифікат', icon: 'gift', color: '#EC4899', enabled: true },
];

const DEFAULT_DELIVERY_SERVICES = [
  { id: 'novaposhta', name: 'Нова Пошта', color: '#EF4444', enabled: true },
  { id: 'ukrposhta', name: 'Укрпошта', color: '#F59E0B', enabled: true },
  { id: 'meest', name: 'Meest Express', color: '#0EA5E9', enabled: true },
  { id: 'courier', name: 'Власний курʼєр', color: '#10B981', enabled: true },
];

function hashSecret(plain) {
  if (!plain && plain !== '0') return '';
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain), salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(plain, stored) {
  if (!stored || !plain) return false;
  const parts = String(stored).split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  try {
    const derived = crypto.scryptSync(String(plain), salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function atomicWriteBuffer(targetPath, buf) {
  ensureDir(path.dirname(targetPath));
  const tmpPath = `${targetPath}.tmp`;
  const fd = fs.openSync(tmpPath, 'w');
  try {
    fs.writeFileSync(fd, buf);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.renameSync(tmpPath, targetPath);
  } catch {
    fs.copyFileSync(tmpPath, targetPath);
    try { fs.unlinkSync(tmpPath); } catch {}
  }
}

function safeAddColumn(db, table, column, definition) {
  try {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!cols.some(c => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  } catch (e) {
    console.warn(`Migration skipped for ${table}.${column}:`, e.message);
  }
}

class SqlJsAdapter {
  constructor(sqlDb, filePath) {
    this._db = sqlDb;
    this._filePath = filePath;
    this._inTx = false;
  }
  save() {
    if (this._inTx) return;
    atomicWriteBuffer(this._filePath, Buffer.from(this._db.export()));
  }
  pragma(stmt) {
    try { this._db.exec(`PRAGMA ${stmt};`); } catch {}
  }
  exec(sql) {
    this._db.exec(sql);
    this.save();
  }
  prepare(sql) {
    const adapter = this;
    return {
      get(...params) {
        const stmt = adapter._db.prepare(sql);
        try {
          if (params.length) stmt.bind(params);
          return stmt.step() ? stmt.getAsObject() : undefined;
        } finally {
          stmt.free();
        }
      },
      all(...params) {
        const stmt = adapter._db.prepare(sql);
        const rows = [];
        try {
          if (params.length) stmt.bind(params);
          while (stmt.step()) rows.push(stmt.getAsObject());
          return rows;
        } finally {
          stmt.free();
        }
      },
      run(...params) {
        adapter._db.run(sql, params);
        const res = adapter._db.exec('SELECT last_insert_rowid() as id');
        const lastInsertRowid = res[0]?.values?.[0]?.[0] ?? 0;
        adapter.save();
        return { lastInsertRowid };
      },
    };
  }
  transaction(fn) {
    const adapter = this;
    return (...args) => {
      if (adapter._inTx) return fn(...args);
      adapter._inTx = true;
      adapter._db.exec('BEGIN TRANSACTION;');
      try {
        const result = fn(...args);
        adapter._db.exec('COMMIT;');
        adapter._inTx = false;
        adapter.save();
        return result;
      } catch (e) {
        try { adapter._db.exec('ROLLBACK;'); } catch {}
        adapter._inTx = false;
        throw e;
      }
    };
  }
  close() {
    this.save();
    this._db.close();
  }
}

function createSchema(db) {
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'staff')),
      password_hash TEXT NOT NULL DEFAULT '',
      pin_hash TEXT NOT NULL DEFAULT '',
      avatar_color TEXT NOT NULL DEFAULT '#2563EB',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE,
      barcode TEXT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Загальне',
      cost_price REAL NOT NULL DEFAULT 0,
      sale_price REAL NOT NULL DEFAULT 0,
      stock_qty REAL NOT NULL DEFAULT 0,
      min_stock REAL NOT NULL DEFAULT 5,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'reserved', 'discontinued')),
      unit TEXT NOT NULL DEFAULT 'шт',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      social_handle TEXT,
      address TEXT,
      notes TEXT,
      total_spent REAL NOT NULL DEFAULT 0,
      last_purchase_at TEXT,
      loyalty_points REAL NOT NULL DEFAULT 0,
      loyalty_discount_pct REAL NOT NULL DEFAULT 0,
      is_vip INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loyalty_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      order_id INTEGER,
      order_number TEXT,
      type TEXT NOT NULL,
      points REAL NOT NULL DEFAULT 0,
      amount REAL NOT NULL DEFAULT 0,
      description TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_name TEXT,
      phone TEXT,
      email TEXT,
      payment_terms TEXT,
      notes TEXT,
      balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER,
      user_id INTEGER,
      status TEXT NOT NULL DEFAULT 'new',
      payment_method TEXT NOT NULL DEFAULT 'cash',
      payment_status TEXT NOT NULL DEFAULT 'paid_full',
      paid_amount REAL NOT NULL DEFAULT 0,
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      loyalty_discount REAL NOT NULL DEFAULT 0,
      loyalty_points_used REAL NOT NULL DEFAULT 0,
      loyalty_points_earned REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      total_cost REAL NOT NULL DEFAULT 0,
      delivery_enabled INTEGER NOT NULL DEFAULT 0,
      delivery_service TEXT DEFAULT '',
      delivery_type TEXT DEFAULT 'branch',
      delivery_tracking TEXT DEFAULT '',
      delivery_address TEXT DEFAULT '',
      notes TEXT,
      stock_deducted INTEGER NOT NULL DEFAULT 0,
      loyalty_recorded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      sku TEXT,
      qty REAL NOT NULL,
      unit_price REAL NOT NULL,
      unit_cost REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER,
      user_id INTEGER,
      doc_number TEXT NOT NULL UNIQUE,
      total REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft',
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_id INTEGER NOT NULL,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      qty REAL NOT NULL,
      unit_cost REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stocktakes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      user_id INTEGER,
      status TEXT NOT NULL DEFAULT 'in_progress',
      blind_mode INTEGER NOT NULL DEFAULT 0,
      total_expected_qty REAL NOT NULL DEFAULT 0,
      total_actual_qty REAL NOT NULL DEFAULT 0,
      scanner_count INTEGER NOT NULL DEFAULT 0,
      manual_count INTEGER NOT NULL DEFAULT 0,
      closing_comment TEXT,
      started_at TEXT NOT NULL,
      approved_by INTEGER,
      approved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS stocktake_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stocktake_id INTEGER NOT NULL,
      product_id INTEGER,
      sku TEXT,
      barcode TEXT,
      name TEXT NOT NULL,
      category TEXT,
      expected_qty REAL NOT NULL DEFAULT 0,
      actual_qty REAL NOT NULL DEFAULT 0,
      cost_price REAL NOT NULL DEFAULT 0,
      sale_price REAL NOT NULL DEFAULT 0,
      scan_source TEXT NOT NULL DEFAULT 'none',
      is_new_item INTEGER NOT NULL DEFAULT 0,
      was_restored INTEGER NOT NULL DEFAULT 0,
      is_discontinued INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      file_path TEXT,
      file_name TEXT,
      entity_type TEXT,
      entity_id INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Safe v1.1 migrations for existing DBs
  safeAddColumn(db, 'products', 'image_data', "TEXT DEFAULT ''");
  safeAddColumn(db, 'customers', 'loyalty_points', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'customers', 'loyalty_discount_pct', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'customers', 'is_vip', 'INTEGER NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'payment_status', "TEXT NOT NULL DEFAULT 'paid_full'");
  safeAddColumn(db, 'orders', 'paid_amount', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'loyalty_discount', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'loyalty_points_used', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'loyalty_points_earned', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'delivery_enabled', 'INTEGER NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'delivery_service', "TEXT DEFAULT ''");
  safeAddColumn(db, 'orders', 'delivery_type', "TEXT DEFAULT 'branch'");
  safeAddColumn(db, 'orders', 'delivery_tracking', "TEXT DEFAULT ''");
  safeAddColumn(db, 'orders', 'delivery_address', "TEXT DEFAULT ''");
  safeAddColumn(db, 'orders', 'loyalty_recorded', 'INTEGER NOT NULL DEFAULT 0');
  // Safe v2.1 migrations for inline editing
  safeAddColumn(db, 'orders', 'source', "TEXT DEFAULT 'store'");
  safeAddColumn(db, 'orders', 'recipient_name', "TEXT DEFAULT ''");
  safeAddColumn(db, 'orders', 'recipient_phone', "TEXT DEFAULT ''");
  safeAddColumn(db, 'orders', 'payments_json', "TEXT DEFAULT '[]'");
  safeAddColumn(db, 'orders', 'delivery_cost', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'gift_wrap_cost', 'REAL NOT NULL DEFAULT 0');
  safeAddColumn(db, 'orders', 'customer_name_override', "TEXT DEFAULT ''");
  safeAddColumn(db, 'orders', 'custom_status_label', "TEXT DEFAULT ''");
  safeAddColumn(db, 'order_items', 'discount', 'REAL NOT NULL DEFAULT 0');

  // Ensure v1.1 default settings exist
  const defaultSettings = {
    store_name: 'Магазин Pro',
    store_phone: '+380 67 000 00 00',
    store_address: 'м. Київ, вул. Хрещатик, 1',
    store_social: '@magazyn_pro',
    store_edrpou: '',
    store_iban: '',
    receipt_footer: 'Дякуємо за покупку!',
    store_logo_mode: 'generated',
    store_logo_initials: 'МP',
    store_logo_color: '#2563EB',
    store_logo_data: '',
    printer_profile: '58mm',
    payment_methods_json: JSON.stringify(DEFAULT_PAYMENT_METHODS),
    delivery_services_json: JSON.stringify(DEFAULT_DELIVERY_SERVICES),
    loyalty_cashback_pct: '5',
    loyalty_point_value: '1',
    loyalty_activation_days: '0',
    currency: '₴',
    monthly_plan: '150000',
    lang: 'uk',
    perf_mode: 'auto',
    guest_enabled: '1',
    blind_stocktake_staff: '1',
    sound_enabled: '1',
    sound_volume: '75',
    backup_retention: '30',
  };
  const insSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) insSetting.run(k, v);
}

function seedIfEmpty(db) {
  // v2.0 Release Ready: clean database with zero fake/demo users or orders.
  // First-Run Setup Wizard creates the real Store profile and Administrator.
  return;
}

class StoreDatabase {
  constructor(dataDir, sqlDb, SQL) {
    this.dataDir = dataDir;
    this.backupsDir = path.join(dataDir, 'backups');
    this.attachmentsDir = path.join(dataDir, 'attachments');
    this.dbPath = path.join(this.dataDir, 'store_crm.db');
    this.SQL = SQL;
    this.db = new SqlJsAdapter(sqlDb, this.dbPath);
    createSchema(this.db);
    seedIfEmpty(this.db);
    this.ensureDailyBackup();
  }

  static async open(dataDir) {
    ensureDir(dataDir);
    ensureDir(path.join(dataDir, 'backups'));
    ensureDir(path.join(dataDir, 'attachments'));
    ensureDir(path.join(dataDir, 'images'));
    const SQL = await initSqlJs();
    const dbPath = path.join(dataDir, 'store_crm.db');
    const sqlDb = fs.existsSync(dbPath) ? new SQL.Database(fs.readFileSync(dbPath)) : new SQL.Database();
    return new StoreDatabase(dataDir, sqlDb, SQL);
  }

  close() {
    if (this.db) { this.db.close(); this.db = null; }
  }

  logAudit(user, action, entityType = '', entityId = '', details = {}) {
    try {
      this.db.prepare('INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        user?.id ?? null, user?.name ?? 'System', action, entityType, String(entityId ?? ''), JSON.stringify(details || {}), new Date().toISOString()
      );
    } catch {}
  }

  ensureDailyBackup() {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const files = fs.readdirSync(this.backupsDir);
      if (!files.some(f => f.includes(today) && f.endsWith('.db'))) this.createBackup(`auto_${today}`);
    } catch {}
  }

  createBackup(label = 'manual') {
    ensureDir(this.backupsDir);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const safeLabel = String(label).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'manual';
    const fileName = `magazyn_pro_${safeLabel}_${stamp}.db`;
    const targetPath = path.join(this.backupsDir, fileName);
    try {
      this.db.save();
      fs.copyFileSync(this.dbPath, targetPath);
    } catch (e) {
      return { ok: false, error: e.message };
    }
    const retentionRow = this.db.prepare("SELECT value FROM settings WHERE key = 'backup_retention'").get();
    const keep = Math.max(14, Math.min(30, Number(retentionRow?.value || 30)));
    const allBackups = fs.readdirSync(this.backupsDir).filter(f => f.endsWith('.db')).sort().reverse();
    for (const old of allBackups.slice(keep)) {
      try { fs.unlinkSync(path.join(this.backupsDir, old)); } catch {}
    }
    return { ok: true, fileName, targetPath };
  }

  listBackups() {
    ensureDir(this.backupsDir);
    return fs.readdirSync(this.backupsDir).filter(f => f.endsWith('.db')).map(name => {
      const full = path.join(this.backupsDir, name);
      const st = fs.statSync(full);
      return { name, path: full, sizeBytes: st.size, createdAt: st.mtime.toISOString(), isAuto: name.includes('_auto_') };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  restoreBackup(fileName) {
    const source = path.join(this.backupsDir, path.basename(fileName));
    if (!fs.existsSync(source)) return { ok: false, error: 'Backup file not found' };
    this.createBackup('pre_restore');
    this.close();
    fs.copyFileSync(source, this.dbPath);
    const sqlDb = new this.SQL.Database(fs.readFileSync(this.dbPath));
    this.db = new SqlJsAdapter(sqlDb, this.dbPath);
    createSchema(this.db);
    return { ok: true };
  }

  verifyAdminSecret(secret) {
    const admins = this.db.prepare("SELECT * FROM users WHERE role = 'admin' AND is_active = 1").all();
    for (const admin of admins) {
      if (verifySecret(secret, admin.password_hash) || verifySecret(secret, admin.pin_hash)) {
        return { ok: true, admin: { id: admin.id, name: admin.name, role: admin.role } };
      }
    }
    return { ok: false };
  }
}

module.exports = { StoreDatabase, hashSecret, verifySecret, ensureDir, DEFAULT_PAYMENT_METHODS, DEFAULT_DELIVERY_SERVICES };
