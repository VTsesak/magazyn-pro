const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { autoUpdater } = require('electron-updater');
const { StoreDatabase, hashSecret, verifySecret, ensureDir } = require('./db.cjs');

app.setName('MagazynPro');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let mainWindow = null;
let storeDb = null;

function copyDirRecursive(src, dest) {
  ensureDir(dest);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (!fs.existsSync(destPath)) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function getConfigPath() {
  return path.join(app.getPath('appData'), 'MagazynPro', 'app_config.json');
}

function migrateLegacyDataDir(newDir) {
  const legacyDir = path.join(app.getPath('appData'), 'UniversalStoreCRM', 'data');
  const newDb = path.join(newDir, 'store_crm.db');
  if (!fs.existsSync(newDb) && fs.existsSync(legacyDir)) {
    try {
      copyDirRecursive(legacyDir, newDir);
      console.log('Migrated legacy data from UniversalStoreCRM to MagazynPro');
    } catch (e) {
      console.warn('Legacy migration failed:', e.message);
    }
  }
}

function getDataDir() {
  const defaultDir = path.join(app.getPath('appData'), 'MagazynPro', 'data');
  try {
    const cfgPath = getConfigPath();
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg.customDataDir && typeof cfg.customDataDir === 'string') {
        ensureDir(cfg.customDataDir);
        return cfg.customDataDir;
      }
    }
  } catch {}
  ensureDir(defaultDir);
  migrateLegacyDataDir(defaultDir);
  return defaultDir;
}

function saveCustomDataDir(dirPath) {
  const cfgPath = getConfigPath();
  ensureDir(path.dirname(cfgPath));
  fs.writeFileSync(cfgPath, JSON.stringify({ customDataDir: dirPath }, null, 2), 'utf8');
}

let cachedPerfInfo = null;
async function detectSystemPerformance() {
  if (cachedPerfInfo) return cachedPerfInfo;
  const cpus = os.cpus() || [];
  const cpuCores = cpus.length || 1;
  const cpuModel = String(cpus[0]?.model || 'Unknown CPU').trim();
  const ramGb = Math.round((os.totalmem() / 1024 ** 3) * 10) / 10;

  let gpuName = '';
  let hasDiscreteGpu = false;
  try {
    const gpuInfo = await app.getGPUInfo('basic');
    const devices = Array.isArray(gpuInfo?.gpuDevice) ? gpuInfo.gpuDevice : [];
    const active = devices.find(d => d.active) || devices[0];
    if (active) gpuName = String(active.description || active.deviceString || '').trim();
    const gpuStr = devices.map(d => `${d.description || ''} ${d.vendorId || ''}`).join(' ').toLowerCase();
    if (/nvidia|geforce|rtx|gtx|quadro|radeon\s+rx|rx\s*\d{3,4}|arc\s+a\d/i.test(gpuStr)) hasDiscreteGpu = true;
  } catch {}

  const weakCpuRe = /celeron|pentium|atom|n4020|n4000|n3350|n4500|n5000|n5100|n100|j4005|j4105|j4125|athlon\s*silver/i;
  const weakGpuRe = /uhd\s*graphics\s*600|uhd\s*graphics\s*605|uhd\s*graphics\s*610|intel\(r\)\s*hd\s*graphics(?!\s*(5|6)\d00)|microsoft basic/i;

  const reasons = [];
  if (cpuCores <= 2) reasons.push(`CPU ${cpuCores} cores`);
  else if (cpuCores <= 4 && !hasDiscreteGpu) reasons.push(`CPU ${cpuCores} cores (iGPU)`);
  if (weakCpuRe.test(cpuModel)) reasons.push(`weak CPU (${cpuModel})`);
  if (ramGb <= 8.1 && weakCpuRe.test(cpuModel)) reasons.push(`RAM ${ramGb} GB`);
  else if (ramGb <= 4.1) reasons.push(`RAM ${ramGb} GB`);
  if (gpuName && weakGpuRe.test(gpuName)) reasons.push(`weak GPU (${gpuName})`);

  const isWeak = reasons.length > 0;
  cachedPerfInfo = { isWeak, recommendedMode: isWeak ? 'performance' : 'full', cpuModel, cpuCores, ramGb, gpuName: gpuName || (hasDiscreteGpu ? 'Discrete GPU' : 'Integrated GPU'), hasDiscreteGpu, reasons };
  return cachedPerfInfo;
}

function recordOrderLoyalty(db, order, customerId, actor, now) {
  if (!customerId || order.loyalty_recorded) return;
  const cashbackRow = db.prepare("SELECT value FROM settings WHERE key = 'loyalty_cashback_pct'").get();
  const cashbackPct = Math.max(0, Number(cashbackRow?.value ?? 5));
  const earned = Math.floor((Number(order.total || 0) * cashbackPct) / 100);
  const used = Number(order.loyalty_points_used || 0);

  if (used > 0) {
    db.prepare('UPDATE customers SET loyalty_points = MAX(0, loyalty_points - ?) WHERE id = ?').run(used, customerId);
    db.prepare('INSERT INTO loyalty_transactions (customer_id, order_id, order_number, type, points, amount, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      customerId, order.id, order.order_number, 'spend', -used, order.loyalty_discount || used, `Списання бонусів у чеку ${order.order_number}`, now
    );
  }
  if (earned > 0) {
    db.prepare('UPDATE customers SET loyalty_points = loyalty_points + ? WHERE id = ?').run(earned, customerId);
    db.prepare('INSERT INTO loyalty_transactions (customer_id, order_id, order_number, type, points, amount, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      customerId, order.id, order.order_number, 'earn', earned, order.total, `Кешбек ${cashbackPct}% за чек ${order.order_number}`, now
    );
  }
  db.prepare('UPDATE orders SET loyalty_recorded = 1, loyalty_points_earned = ? WHERE id = ?').run(earned, order.id);
}

function handleDbCall(channel, payload = {}) {
  const db = storeDb.db;
  const now = new Date().toISOString();
  const actor = payload.__user || null;

  switch (channel) {
    case 'users:listPublic':
      return db.prepare('SELECT id, name, role, avatar_color, is_active, created_at FROM users WHERE is_active = 1 ORDER BY role ASC, id ASC').all();
    case 'users:listAll':
      return db.prepare('SELECT id, name, role, avatar_color, is_active, created_at FROM users ORDER BY id ASC').all();
    case 'users:login': {
      const user = db.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(payload.userId);
      if (!user) return { ok: false, error: 'user_not_found' };
      const ok = payload.mode === 'pin'
        ? verifySecret(payload.secret, user.pin_hash)
        : (verifySecret(payload.secret, user.password_hash) || verifySecret(payload.secret, user.pin_hash));
      if (!ok) return { ok: false, error: 'invalid_credentials' };
      storeDb.logAudit(user, 'auth.login', 'user', user.id, { mode: payload.mode || 'password' });
      return { ok: true, user: { id: user.id, name: user.name, role: user.role, avatar_color: user.avatar_color } };
    }
    case 'users:verifyAdmin':
      return storeDb.verifyAdminSecret(payload.secret);
    case 'users:create': {
      const res = db.prepare('INSERT INTO users (name, role, password_hash, pin_hash, avatar_color, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run(
        payload.name, payload.role === 'admin' ? 'admin' : 'staff', hashSecret(payload.password || '1234'), hashSecret(payload.pin || '0000'), payload.avatar_color || '#6366F1', now
      );
      storeDb.logAudit(actor, 'user.create', 'user', res.lastInsertRowid, { name: payload.name, role: payload.role });
      return { ok: true, id: Number(res.lastInsertRowid) };
    }
    case 'users:update': {
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
      if (!existing) return { ok: false };
      if (existing.role === 'admin' && (payload.role === 'staff' || payload.is_active === 0)) {
        const activeAdmins = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND is_active = 1").get().c;
        if (activeAdmins <= 1) return { ok: false, error: 'cannot_remove_last_admin' };
      }
      db.prepare('UPDATE users SET name=?, role=?, password_hash=?, pin_hash=?, avatar_color=?, is_active=? WHERE id=?').run(
        payload.name ?? existing.name, payload.role ?? existing.role, payload.password ? hashSecret(payload.password) : existing.password_hash,
        payload.pin ? hashSecret(payload.pin) : existing.pin_hash, payload.avatar_color ?? existing.avatar_color, payload.is_active ?? existing.is_active, payload.id
      );
      storeDb.logAudit(actor, 'user.update', 'user', payload.id, { name: payload.name });
      return { ok: true };
    }
    case 'system:integrity': {
      const row = db.prepare('PRAGMA integrity_check').get();
      return { ok: row && Object.values(row)[0] === 'ok', result: row ? Object.values(row)[0] : 'unknown' };
    }

    case 'settings:getAll': {
      const rows = db.prepare('SELECT key, value FROM settings').all();
      const map = {};
      for (const r of rows) map[r.key] = r.value;
      return map;
    }
    case 'settings:setMany': {
      const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
      db.transaction((entries) => { for (const [k, v] of entries) stmt.run(k, String(v ?? '')); })(Object.entries(payload.values || {}));
      storeDb.logAudit(actor, 'settings.update', 'settings', 'global', Object.keys(payload.values || {}));
      return { ok: true };
    }

    case 'products:list': {
      const isAdmin = payload.role === 'admin';
      const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
      return rows.map(r => isAdmin ? r : { ...r, cost_price: null });
    }
    case 'products:save': {
      const p = payload.product;
      if (p.id) {
        db.prepare('UPDATE products SET sku=?, barcode=?, name=?, category=?, cost_price=?, sale_price=?, stock_qty=?, min_stock=?, status=?, unit=?, image_data=?, updated_at=? WHERE id=?').run(
          p.sku || null, p.barcode || '', p.name, p.category || 'Загальне', Number(p.cost_price || 0), Number(p.sale_price || 0), Number(p.stock_qty || 0), Number(p.min_stock || 0), p.status || 'active', p.unit || 'шт', p.image_data || '', now, p.id
        );
        storeDb.logAudit(actor, 'product.update', 'product', p.id, { name: p.name });
        return { ok: true, id: p.id };
      }
      const res = db.prepare('INSERT INTO products (sku, barcode, name, category, cost_price, sale_price, stock_qty, min_stock, status, unit, image_data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        p.sku || `SKU-${Date.now().toString().slice(-5)}`, p.barcode || '', p.name, p.category || 'Загальне', Number(p.cost_price || 0), Number(p.sale_price || 0), Number(p.stock_qty || 0), Number(p.min_stock || 5), p.status || 'active', p.unit || 'шт', p.image_data || '', now
      );
      storeDb.logAudit(actor, 'product.create', 'product', res.lastInsertRowid, { name: p.name });
      return { ok: true, id: Number(res.lastInsertRowid) };
    }
    case 'products:delete':
      db.prepare('DELETE FROM products WHERE id = ?').run(payload.id);
      storeDb.logAudit(actor, 'product.delete', 'product', payload.id, {});
      return { ok: true };

    case 'customers:list':
      return db.prepare('SELECT * FROM customers ORDER BY id DESC').all();
    case 'customers:save': {
      const c = payload.customer;
      if (c.id) {
        db.prepare('UPDATE customers SET name=?, phone=?, email=?, social_handle=?, address=?, notes=?, loyalty_discount_pct=?, is_vip=? WHERE id=?').run(
          c.name, c.phone || '', c.email || '', c.social_handle || '', c.address || '', c.notes || '', Number(c.loyalty_discount_pct || 0), c.is_vip ? 1 : 0, c.id
        );
        return { ok: true, id: c.id };
      }
      const res = db.prepare('INSERT INTO customers (name, phone, email, social_handle, address, notes, total_spent, loyalty_points, loyalty_discount_pct, is_vip, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)').run(
        c.name, c.phone || '', c.email || '', c.social_handle || '', c.address || '', c.notes || '', Number(c.loyalty_discount_pct || 0), c.is_vip ? 1 : 0, now
      );
      return { ok: true, id: Number(res.lastInsertRowid) };
    }
    case 'customers:delete':
      db.prepare('DELETE FROM customers WHERE id = ?').run(payload.id);
      return { ok: true };

    case 'loyalty:list':
      return db.prepare(`
        SELECT lt.*, c.name as customer_name, c.phone as customer_phone
        FROM loyalty_transactions lt
        LEFT JOIN customers c ON c.id = lt.customer_id
        ORDER BY lt.id DESC LIMIT 200
      `).all();
    case 'loyalty:adjust': {
      const { customer_id, points, description } = payload;
      const pts = Number(points || 0);
      db.prepare('UPDATE customers SET loyalty_points = MAX(0, loyalty_points + ?) WHERE id = ?').run(pts, customer_id);
      db.prepare('INSERT INTO loyalty_transactions (customer_id, order_id, order_number, type, points, amount, description, created_at) VALUES (?, NULL, NULL, ?, ?, 0, ?, ?)').run(
        customer_id, pts >= 0 ? 'earn' : 'spend', pts, description || (pts >= 0 ? 'Ручне нарахування' : 'Ручне списання'), now
      );
      storeDb.logAudit(actor, 'loyalty.adjust', 'customer', customer_id, { points: pts, description });
      return { ok: true };
    }

    case 'suppliers:list':
      return db.prepare('SELECT * FROM suppliers ORDER BY id DESC').all();
    case 'suppliers:save': {
      const s = payload.supplier;
      if (s.id) {
        db.prepare('UPDATE suppliers SET name=?, contact_name=?, phone=?, email=?, payment_terms=?, notes=?, balance=? WHERE id=?').run(
          s.name, s.contact_name || '', s.phone || '', s.email || '', s.payment_terms || '', s.notes || '', Number(s.balance || 0), s.id
        );
        return { ok: true, id: s.id };
      }
      const res = db.prepare('INSERT INTO suppliers (name, contact_name, phone, email, payment_terms, notes, balance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        s.name, s.contact_name || '', s.phone || '', s.email || '', s.payment_terms || '', s.notes || '', Number(s.balance || 0), now
      );
      return { ok: true, id: Number(res.lastInsertRowid) };
    }

    case 'orders:list': {
      const isAdmin = payload.role === 'admin';
      const orders = db.prepare(`
        SELECT o.*, COALESCE(c.name, NULLIF(o.customer_name_override, '')) as customer_name, u.name as user_name
        FROM orders o
        LEFT JOIN customers c ON c.id = o.customer_id
        LEFT JOIN users u ON u.id = o.user_id
        ORDER BY o.id DESC
      `).all();
      const itemStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
      return orders.map(o => ({
        ...o,
        total_cost: isAdmin ? o.total_cost : null,
        items: itemStmt.all(o.id).map(it => isAdmin ? it : { ...it, unit_cost: null }),
      }));
    }
    case 'orders:create': {
      const {
        customer_id, status = 'paid', payment_method = 'cash', payment_status = 'paid_full',
        paid_amount = 0, discount = 0, loyalty_discount = 0, loyalty_points_used = 0,
        delivery_enabled = 0, delivery_service = '', delivery_type = 'branch',
        delivery_tracking = '', delivery_address = '', notes = '', items = [],
        source = 'store', recipient_name = '', recipient_phone = '', payments_json = '[]',
        delivery_cost = 0, gift_wrap_cost = 0, customer_name_override = '', custom_status_label = '',
      } = payload;
      const shouldDeduct = status === 'paid' || status === 'completed';
      const tx = db.transaction(() => {
        let subtotal = 0;
        let totalCost = 0;
        const enriched = items.map(it => {
          const prod = it.product_id ? db.prepare('SELECT * FROM products WHERE id = ?').get(it.product_id) : null;
          const unitPrice = Number(it.unit_price ?? prod?.sale_price ?? 0);
          const unitCost = Number(prod?.cost_price ?? 0);
          const qty = Number(it.qty || 1);
          const itemDisc = Number(it.discount || 0);
          subtotal += Math.max(0, unitPrice * qty - itemDisc);
          totalCost += unitCost * qty;
          return { ...it, product_name: it.product_name || prod?.name || 'Товар', sku: prod?.sku || '', qty, unit_price: unitPrice, unit_cost: unitCost, discount: itemDisc };
        });
        const total = Math.max(0, subtotal - Number(discount || 0) - Number(loyalty_discount || 0) + Number(delivery_cost || 0) + Number(gift_wrap_cost || 0));
        const safePaid = payment_status === 'paid_full' ? total : payment_status === 'unpaid' || payment_status === 'cod' ? 0 : Math.min(total, Number(paid_amount || 0));
        const orderNo = `ORD-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
        const res = db.prepare(`
          INSERT INTO orders (order_number, customer_id, user_id, status, payment_method, payment_status, paid_amount, subtotal, discount, loyalty_discount, loyalty_points_used, loyalty_points_earned, total, total_cost, delivery_enabled, delivery_service, delivery_type, delivery_tracking, delivery_address, notes, stock_deducted, loyalty_recorded, source, recipient_name, recipient_phone, payments_json, delivery_cost, gift_wrap_cost, customer_name_override, custom_status_label, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          orderNo, customer_id || null, actor?.id ?? null, status, payment_method, payment_status, safePaid, subtotal,
          Number(discount || 0), Number(loyalty_discount || 0), Number(loyalty_points_used || 0), total, totalCost,
          delivery_enabled ? 1 : 0, delivery_service || '', delivery_type || 'branch', delivery_tracking || '', delivery_address || '', notes, shouldDeduct ? 1 : 0,
          source || 'store', recipient_name || '', recipient_phone || '', typeof payments_json === 'string' ? payments_json : JSON.stringify(payments_json || []),
          Number(delivery_cost || 0), Number(gift_wrap_cost || 0), customer_name_override || '', custom_status_label || '', now
        );
        const orderId = Number(res.lastInsertRowid);
        const insItem = db.prepare('INSERT INTO order_items (order_id, product_id, product_name, sku, qty, unit_price, unit_cost, discount) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        const decStock = db.prepare('UPDATE products SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ?');
        for (const it of enriched) {
          insItem.run(orderId, it.product_id || null, it.product_name, it.sku, it.qty, it.unit_price, it.unit_cost, it.discount || 0);
          if (shouldDeduct && it.product_id) decStock.run(it.qty, now, it.product_id);
        }
        if (shouldDeduct && customer_id) {
          db.prepare('UPDATE customers SET total_spent = total_spent + ?, last_purchase_at = ? WHERE id = ?').run(total, now, customer_id);
          recordOrderLoyalty(db, { id: orderId, order_number: orderNo, total, loyalty_discount, loyalty_points_used, loyalty_recorded: 0 }, customer_id, actor, now);
        }
        storeDb.logAudit(actor, 'order.create', 'order', orderId, { orderNo, total, status, payment_method, payment_status, source });
        return { ok: true, id: orderId, order_number: orderNo };
      });
      return tx();
    }
    case 'orders:update': {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(payload.id);
      if (!order) return { ok: false, error: 'order_not_found' };
      const oldItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
      const patch = payload.patch || {};
      const nextItemsRaw = Array.isArray(payload.items) ? payload.items : null;

      return db.transaction(() => {
        const nextStatus = patch.status !== undefined ? patch.status : order.status;
        const nextDeduct = (nextStatus === 'paid' || nextStatus === 'completed') ? 1 : 0;
        const wasDeduct = order.stock_deducted ? 1 : 0;

        // Build enriched items if updated, else keep existing
        let finalItems = oldItems;
        if (nextItemsRaw) {
          finalItems = nextItemsRaw.map(it => {
            const prod = it.product_id ? db.prepare('SELECT * FROM products WHERE id = ?').get(it.product_id) : null;
            const unitPrice = Number(it.unit_price ?? prod?.sale_price ?? 0);
            const unitCost = it.unit_cost != null ? Number(it.unit_cost) : Number(prod?.cost_price ?? 0);
            const qty = Math.max(1, Number(it.qty || 1));
            const itemDisc = Math.max(0, Number(it.discount || 0));
            return {
              product_id: it.product_id || null,
              product_name: it.product_name || prod?.name || 'Товар',
              sku: it.sku || prod?.sku || '',
              qty,
              unit_price: unitPrice,
              unit_cost: unitCost,
              discount: itemDisc,
            };
          });
        }

        // Compute stock delta per product_id
        const oldDeductMap = new Map();
        if (wasDeduct) {
          for (const it of oldItems) if (it.product_id) oldDeductMap.set(it.product_id, (oldDeductMap.get(it.product_id) || 0) + Number(it.qty || 0));
        }
        const newDeductMap = new Map();
        if (nextDeduct) {
          for (const it of finalItems) if (it.product_id) newDeductMap.set(it.product_id, (newDeductMap.get(it.product_id) || 0) + Number(it.qty || 0));
        }
        const prodIds = new Set([...oldDeductMap.keys(), ...newDeductMap.keys()]);
        for (const pid of prodIds) {
          const delta = (newDeductMap.get(pid) || 0) - (oldDeductMap.get(pid) || 0);
          if (delta !== 0) {
            db.prepare('UPDATE products SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ?').run(delta, now, pid);
          }
        }

        if (nextItemsRaw) {
          db.prepare('DELETE FROM order_items WHERE order_id = ?').run(order.id);
          const insItem = db.prepare('INSERT INTO order_items (order_id, product_id, product_name, sku, qty, unit_price, unit_cost, discount) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
          for (const it of finalItems) {
            insItem.run(order.id, it.product_id, it.product_name, it.sku, it.qty, it.unit_price, it.unit_cost, it.discount || 0);
          }
        }

        const subtotal = finalItems.reduce((s, it) => s + Math.max(0, Number(it.qty || 1) * Number(it.unit_price || 0) - Number(it.discount || 0)), 0);
        const totalCost = finalItems.reduce((s, it) => s + Number(it.qty || 1) * Number(it.unit_cost || 0), 0);
        const nextDiscount = patch.discount !== undefined ? Number(patch.discount || 0) : Number(order.discount || 0);
        const nextLoyaltyDisc = patch.loyalty_discount !== undefined ? Number(patch.loyalty_discount || 0) : Number(order.loyalty_discount || 0);
        const nextDeliveryCost = patch.delivery_cost !== undefined ? Number(patch.delivery_cost || 0) : Number(order.delivery_cost || 0);
        const nextGiftWrap = patch.gift_wrap_cost !== undefined ? Number(patch.gift_wrap_cost || 0) : Number(order.gift_wrap_cost || 0);
        const total = Math.max(0, subtotal - nextDiscount - nextLoyaltyDisc + nextDeliveryCost + nextGiftWrap);

        let nextPaymentsJson = patch.payments_json !== undefined
          ? (typeof patch.payments_json === 'string' ? patch.payments_json : JSON.stringify(patch.payments_json))
          : (order.payments_json || '[]');
        let nextPayMethod = patch.payment_method !== undefined ? patch.payment_method : order.payment_method;
        let nextPayStatus = patch.payment_status !== undefined ? patch.payment_status : order.payment_status;
        let nextPaidAmount = patch.paid_amount !== undefined ? Number(patch.paid_amount || 0) : Number(order.paid_amount || 0);

        if (patch.payments_json !== undefined) {
          try {
            const arr = typeof patch.payments_json === 'string' ? JSON.parse(patch.payments_json) : patch.payments_json;
            if (Array.isArray(arr)) {
              const sumPaid = arr.reduce((s, p) => s + Number(p.amount || 0), 0);
              nextPaidAmount = sumPaid;
              if (arr.length > 0) nextPayMethod = arr[0].method || nextPayMethod;
              if (arr.length === 0) nextPayStatus = 'unpaid';
              else if (arr.some(p => p.type === 'cod') && sumPaid === 0) nextPayStatus = 'cod';
              else if (sumPaid >= total && total > 0) nextPayStatus = 'paid_full';
              else nextPayStatus = 'partial';
            }
          } catch {}
        } else if (nextPayStatus === 'paid_full') {
          nextPaidAmount = total;
        }

        const nextCustomerId = patch.customer_id !== undefined ? (patch.customer_id || null) : order.customer_id;
        const nextUserId = patch.user_id !== undefined ? (patch.user_id || null) : order.user_id;
        const nextSource = patch.source !== undefined ? patch.source : (order.source || 'store');
        const nextDelEnabled = patch.delivery_enabled !== undefined ? (patch.delivery_enabled ? 1 : 0) : order.delivery_enabled;
        const nextDelService = patch.delivery_service !== undefined ? patch.delivery_service : (order.delivery_service || '');
        const nextDelType = patch.delivery_type !== undefined ? patch.delivery_type : (order.delivery_type || 'branch');
        const nextDelTracking = patch.delivery_tracking !== undefined ? patch.delivery_tracking : (order.delivery_tracking || '');
        const nextDelAddress = patch.delivery_address !== undefined ? patch.delivery_address : (order.delivery_address || '');
        const nextRecipName = patch.recipient_name !== undefined ? patch.recipient_name : (order.recipient_name || '');
        const nextRecipPhone = patch.recipient_phone !== undefined ? patch.recipient_phone : (order.recipient_phone || '');
        const nextCustOverride = patch.customer_name_override !== undefined ? patch.customer_name_override : (order.customer_name_override || '');
        const nextCustomStatus = patch.custom_status_label !== undefined ? patch.custom_status_label : (order.custom_status_label || '');
        const nextNotes = patch.notes !== undefined ? patch.notes : (order.notes || '');
        const nextCreatedAt = patch.created_at !== undefined && patch.created_at ? patch.created_at : order.created_at;

        db.prepare(`
          UPDATE orders SET
            customer_id=?, user_id=?, status=?, payment_method=?, payment_status=?, paid_amount=?,
            subtotal=?, discount=?, loyalty_discount=?, total=?, total_cost=?,
            delivery_enabled=?, delivery_service=?, delivery_type=?, delivery_tracking=?, delivery_address=?,
            notes=?, stock_deducted=?, source=?, recipient_name=?, recipient_phone=?, payments_json=?,
            delivery_cost=?, gift_wrap_cost=?, customer_name_override=?, custom_status_label=?, created_at=?
          WHERE id=?
        `).run(
          nextCustomerId, nextUserId, nextStatus, nextPayMethod, nextPayStatus, nextPaidAmount,
          subtotal, nextDiscount, nextLoyaltyDisc, total, totalCost,
          nextDelEnabled, nextDelService, nextDelType, nextDelTracking, nextDelAddress,
          nextNotes, nextDeduct, nextSource, nextRecipName, nextRecipPhone, nextPaymentsJson,
          nextDeliveryCost, nextGiftWrap, nextCustOverride, nextCustomStatus, nextCreatedAt,
          order.id
        );

        // Sync customer total_spent & loyalty when transitioning into/out of deducted
        if (nextDeduct && !wasDeduct && nextCustomerId) {
          db.prepare('UPDATE customers SET total_spent = total_spent + ?, last_purchase_at = ? WHERE id = ?').run(total, now, nextCustomerId);
          recordOrderLoyalty(db, { ...order, total }, nextCustomerId, actor, now);
        } else if (!nextDeduct && wasDeduct && order.customer_id) {
          db.prepare('UPDATE customers SET total_spent = MAX(0, total_spent - ?) WHERE id = ?').run(order.total, order.customer_id);
        }

        // Build concise audit diff
        const changes = {};
        for (const k of Object.keys(patch)) {
          if (order[k] !== patch[k]) changes[k] = { from: order[k], to: patch[k] };
        }
        if (nextItemsRaw) changes.items = { count: finalItems.length, total };
        storeDb.logAudit(actor, 'order.update', 'order', order.id, changes);
        return { ok: true, id: order.id, total };
      })();
    }
    case 'orders:updateStatus': {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(payload.id);
      if (!order) return { ok: false };
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
      const nextStatus = payload.status;
      const shouldDeduct = nextStatus === 'paid' || nextStatus === 'completed';
      db.transaction(() => {
        if (shouldDeduct && !order.stock_deducted) {
          for (const it of items) if (it.product_id) db.prepare('UPDATE products SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ?').run(it.qty, now, it.product_id);
          if (order.customer_id) {
            db.prepare('UPDATE customers SET total_spent = total_spent + ?, last_purchase_at = ? WHERE id = ?').run(order.total, now, order.customer_id);
            recordOrderLoyalty(db, order, order.customer_id, actor, now);
          }
          db.prepare('UPDATE orders SET status = ?, stock_deducted = 1 WHERE id = ?').run(nextStatus, order.id);
        } else if (nextStatus === 'cancelled' && order.stock_deducted) {
          for (const it of items) if (it.product_id) db.prepare('UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ?').run(it.qty, now, it.product_id);
          if (order.customer_id) db.prepare('UPDATE customers SET total_spent = MAX(0, total_spent - ?) WHERE id = ?').run(order.total, order.customer_id);
          db.prepare('UPDATE orders SET status = ?, stock_deducted = 0 WHERE id = ?').run(nextStatus, order.id);
        } else {
          db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(nextStatus, order.id);
        }
        storeDb.logAudit(actor, 'order.status', 'order', order.id, { from: order.status, to: nextStatus });
      })();
      return { ok: true };
    }

    case 'purchases:list': {
      const rows = db.prepare('SELECT p.*, s.name as supplier_name, u.name as user_name FROM purchases p LEFT JOIN suppliers s ON s.id = p.supplier_id LEFT JOIN users u ON u.id = p.user_id ORDER BY p.id DESC').all();
      const itemStmt = db.prepare('SELECT * FROM purchase_items WHERE purchase_id = ?');
      return rows.map(r => ({ ...r, items: itemStmt.all(r.id) }));
    }
    case 'purchases:create': {
      const { supplier_id, status = 'received', notes = '', items = [] } = payload;
      return db.transaction(() => {
        const total = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unit_cost || 0), 0);
        const docNo = `PR-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
        const purId = Number(db.prepare('INSERT INTO purchases (supplier_id, user_id, doc_number, total, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(supplier_id || null, actor?.id ?? null, docNo, total, status, notes, now).lastInsertRowid);
        const insItem = db.prepare('INSERT INTO purchase_items (purchase_id, product_id, product_name, qty, unit_cost) VALUES (?, ?, ?, ?, ?)');
        for (const it of items) {
          insItem.run(purId, it.product_id || null, it.product_name || 'Товар', Number(it.qty || 0), Number(it.unit_cost || 0));
          if (status === 'received' && it.product_id) {
            db.prepare('UPDATE products SET stock_qty = stock_qty + ?, cost_price = ?, updated_at = ? WHERE id = ?').run(Number(it.qty || 0), Number(it.unit_cost || 0), now, it.product_id);
          }
        }
        if (status === 'received' && supplier_id) db.prepare('UPDATE suppliers SET balance = balance - ? WHERE id = ?').run(total, supplier_id);
        storeDb.logAudit(actor, 'purchase.create', 'purchase', purId, { docNo, total });
        return { ok: true, id: purId, doc_number: docNo };
      })();
    }

    case 'stocktakes:list':
      return db.prepare('SELECT st.*, u.name as user_name, au.name as approved_by_name FROM stocktakes st LEFT JOIN users u ON u.id = st.user_id LEFT JOIN users au ON au.id = st.approved_by ORDER BY st.id DESC').all();
    case 'stocktakes:get': {
      const st = db.prepare('SELECT * FROM stocktakes WHERE id = ?').get(payload.id);
      if (!st) return null;
      return { ...st, items: db.prepare('SELECT * FROM stocktake_items WHERE stocktake_id = ? ORDER BY id ASC').all(st.id) };
    }
    case 'stocktakes:create': {
      const { title, blind_mode = 0 } = payload;
      return db.transaction(() => {
        const products = db.prepare('SELECT * FROM products').all();
        const totalExpected = products.filter(p => p.status !== 'discontinued').reduce((s, p) => s + Number(p.stock_qty || 0), 0);
        const stId = Number(db.prepare("INSERT INTO stocktakes (title, user_id, status, blind_mode, total_expected_qty, total_actual_qty, scanner_count, manual_count, started_at) VALUES (?, ?, 'in_progress', ?, ?, 0, 0, 0, ?)").run(title || `Переоблік ${new Date().toLocaleDateString('uk-UA')}`, actor?.id ?? null, blind_mode ? 1 : 0, totalExpected, now).lastInsertRowid);
        const ins = db.prepare("INSERT INTO stocktake_items (stocktake_id, product_id, sku, barcode, name, category, expected_qty, actual_qty, cost_price, sale_price, scan_source, is_new_item, was_restored, is_discontinued, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'none', 0, 0, ?, ?)");
        for (const p of products) ins.run(stId, p.id, p.sku, p.barcode, p.name, p.category, p.stock_qty, p.cost_price, p.sale_price, p.status === 'discontinued' ? 1 : 0, now);
        return { ok: true, id: stId };
      })();
    }
    case 'stocktakes:updateItem': {
      const { item_id, actual_qty, scan_source = 'manual', was_restored = 0 } = payload;
      const item = db.prepare('SELECT * FROM stocktake_items WHERE id = ?').get(item_id);
      if (!item) return { ok: false };
      db.prepare('UPDATE stocktake_items SET actual_qty=?, scan_source=?, was_restored=?, updated_at=? WHERE id=?').run(Number(actual_qty), scan_source, was_restored ? 1 : item.was_restored, now, item_id);
      const totalActual = db.prepare('SELECT COALESCE(SUM(actual_qty),0) as s FROM stocktake_items WHERE stocktake_id = ?').get(item.stocktake_id).s;
      db.prepare('UPDATE stocktakes SET total_actual_qty=?, scanner_count=scanner_count+?, manual_count=manual_count+? WHERE id=?').run(totalActual, scan_source === 'scanner' ? 1 : 0, scan_source === 'manual' ? 1 : 0, item.stocktake_id);
      return { ok: true };
    }
    case 'stocktakes:addNewItem': {
      const { stocktake_id, barcode, name, qty = 1 } = payload;
      const res = db.prepare("INSERT INTO stocktake_items (stocktake_id, product_id, sku, barcode, name, category, expected_qty, actual_qty, cost_price, sale_price, scan_source, is_new_item, was_restored, is_discontinued, updated_at) VALUES (?, NULL, ?, ?, ?, 'Нові товари', 0, ?, 0, 0, 'scanner', 1, 0, 0, ?)").run(stocktake_id, `NEW-${Date.now().toString().slice(-4)}`, barcode || '', name || `Новий товар ${barcode}`, Number(qty), now);
      return { ok: true, id: Number(res.lastInsertRowid) };
    }
    case 'stocktakes:submitForReview':
      db.prepare("UPDATE stocktakes SET status='pending_review', closing_comment=? WHERE id=?").run(payload.comment || '', payload.id);
      return { ok: true };
    case 'stocktakes:approve': {
      const st = db.prepare('SELECT * FROM stocktakes WHERE id = ?').get(payload.id);
      if (!st) return { ok: false };
      const items = db.prepare('SELECT * FROM stocktake_items WHERE stocktake_id = ?').all(st.id);
      db.transaction(() => {
        for (const it of items) {
          if (it.product_id) {
            if (it.was_restored) db.prepare("UPDATE products SET stock_qty=?, status='active', updated_at=? WHERE id=?").run(it.actual_qty, now, it.product_id);
            else db.prepare('UPDATE products SET stock_qty=?, updated_at=? WHERE id=?').run(it.actual_qty, now, it.product_id);
          } else if (it.is_new_item && it.actual_qty > 0) {
            db.prepare("INSERT INTO products (sku, barcode, name, category, cost_price, sale_price, stock_qty, min_stock, status, unit, updated_at) VALUES (?, ?, ?, ?, 0, 0, ?, 3, 'active', 'шт', ?)").run(it.sku, it.barcode || '', it.name, it.category || 'Нові товари', it.actual_qty, now);
          }
        }
        db.prepare("UPDATE stocktakes SET status='approved', approved_by=?, approved_at=?, closing_comment=? WHERE id=?").run(actor?.id ?? null, now, payload.comment || '', st.id);
      })();
      return { ok: true };
    }

    case 'expenses:list':
      // Strict server-side role guard: staff never receives expenses
      if (payload.role !== 'admin') return [];
      return db.prepare('SELECT e.*, u.name as user_name FROM expenses e LEFT JOIN users u ON u.id = e.user_id ORDER BY e.date DESC, e.id DESC').all();
    case 'expenses:create':
      if (actor?.role !== 'admin') return { ok: false };
      db.prepare('INSERT INTO expenses (user_id, category, amount, description, date, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(actor?.id ?? null, payload.category, Number(payload.amount), payload.description || '', payload.date || now.slice(0, 10), now);
      return { ok: true };
    case 'expenses:delete':
      if (actor?.role !== 'admin') return { ok: false };
      db.prepare('DELETE FROM expenses WHERE id = ?').run(payload.id);
      return { ok: true };

    case 'documents:list':
      return db.prepare('SELECT * FROM documents ORDER BY id DESC').all();
    case 'documents:create':
      db.prepare('INSERT INTO documents (title, type, file_path, file_name, entity_type, entity_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(payload.title, payload.type || 'attachment', payload.file_path || '', payload.file_name || '', payload.entity_type || '', payload.entity_id || null, now);
      return { ok: true };
    case 'documents:delete':
      db.prepare('DELETE FROM documents WHERE id = ?').run(payload.id);
      return { ok: true };

    case 'audit:list':
      if (payload.role !== 'admin') return [];
      return db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 200').all();
    case 'audit:append':
      storeDb.logAudit(actor, payload.action || 'hq.action', payload.entity_type || 'system', payload.entity_id || '', payload.details || {});
      return { ok: true };

    case 'backups:list':
      return storeDb.listBackups();
    case 'backups:create':
      return storeDb.createBackup(payload.label || 'manual');
    case 'backups:restore':
      return storeDb.restoreBackup(payload.fileName);

    case 'import:bulk': {
      const { entity, rows = [], updateExisting = true } = payload;
      let inserted = 0, updated = 0;
      db.transaction(() => {
        if (entity === 'products') {
          for (const r of rows) {
            if (!r.name) continue;
            const ex = (r.sku && db.prepare('SELECT id FROM products WHERE sku = ?').get(r.sku)) || (r.barcode && db.prepare('SELECT id FROM products WHERE barcode = ?').get(r.barcode));
            if (ex && updateExisting) {
              db.prepare('UPDATE products SET name=?, cost_price=?, sale_price=?, stock_qty=?, updated_at=? WHERE id=?').run(r.name, Number(r.cost_price || 0), Number(r.sale_price || 0), Number(r.stock_qty || 0), now, ex.id);
              updated++;
            } else if (!ex) {
              db.prepare("INSERT INTO products (sku, barcode, name, category, cost_price, sale_price, stock_qty, min_stock, status, unit, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 5, 'active', 'шт', ?)").run(r.sku || `IMP-${Date.now().toString().slice(-5)}-${inserted}`, r.barcode || '', r.name, r.category || 'Загальне', Number(r.cost_price || 0), Number(r.sale_price || 0), Number(r.stock_qty || 0), now);
              inserted++;
            }
          }
        }
      })();
      return { ok: true, inserted, updated };
    }

    case 'system:integrity': {
      const row = db.prepare('PRAGMA integrity_check').get();
      const val = row ? Object.values(row)[0] : 'ok';
      return { ok: val === 'ok', result: String(val) };
    }

    default:
      throw new Error(`Unknown DB channel: ${channel}`);
  }
}

function createWindow() {
  const iconCandidates = [
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'dist', 'icon.png'),
    path.join(__dirname, '..', 'public', 'icon.png'),
  ];
  const appIcon = iconCandidates.find((p) => fs.existsSync(p));

  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#F9FAFB',
    title: 'Магазин Pro',
    icon: appIcon,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#FFFFFF',
      symbolColor: '#374151',
      height: 52,
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';
  const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
  if (!app.isPackaged && process.env.USE_DEV_SERVER === '1') mainWindow.loadURL(devUrl);
  else if (fs.existsSync(distIndex)) mainWindow.loadFile(distIndex);
  else mainWindow.loadURL(devUrl);
}

app.whenReady().then(async () => {
  const dataDir = getDataDir();
  storeDb = await StoreDatabase.open(dataDir);

  ipcMain.handle('system:info', () => detectSystemPerformance());
  ipcMain.handle('system:hostname', () => ({ hostname: os.hostname(), osInfo: `${os.type()} ${os.release()}` }));
  ipcMain.handle('system:exportDbBase64', () => {
    const buf = fs.readFileSync(storeDb.dbPath);
    return buf.toString('base64');
  });
  ipcMain.handle('system:importDbBase64', async (_e, b64) => {
    const buf = Buffer.from(String(b64 || ''), 'base64');
    storeDb.createBackup('pre_server_pull');
    const dir = storeDb.dataDir;
    storeDb.close();
    fs.writeFileSync(path.join(dir, 'store_crm.db'), buf);
    storeDb = await StoreDatabase.open(dir);
    return { ok: true };
  });
  ipcMain.handle('system:paths', () => ({ dataDir: storeDb.dataDir, dbPath: storeDb.dbPath, backupsDir: storeDb.backupsDir, attachmentsDir: storeDb.attachmentsDir }));
  ipcMain.handle('system:chooseDataDir', async () => {
    const res = await dialog.showOpenDialog(mainWindow, { title: 'Оберіть папку для даних Магазин Pro', properties: ['openDirectory', 'createDirectory'] });
    if (res.canceled || !res.filePaths[0]) return { ok: false };
    saveCustomDataDir(res.filePaths[0]);
    return { ok: true, dataDir: res.filePaths[0] };
  });
  ipcMain.handle('system:openPath', async (_e, target) => { if (target) await shell.openPath(target); return { ok: true }; });
  ipcMain.handle('db:call', (_e, { channel, payload }) => handleDbCall(channel, payload));
  ipcMain.handle('files:pickAttachment', async () => {
    const res = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'] });
    if (res.canceled || !res.filePaths[0]) return { ok: false };
    const src = res.filePaths[0];
    const fileName = `${Date.now()}_${path.basename(src)}`;
    const dest = path.join(storeDb.attachmentsDir, fileName);
    fs.copyFileSync(src, dest);
    return { ok: true, fileName, filePath: dest };
  });
  ipcMain.handle('print:html', async (_e, { html, title }) => {
    const printWin = new BrowserWindow({ show: false, title: title || 'Магазин Pro — Друк' });
    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    printWin.webContents.print({ silent: false }, () => printWin.close());
    return { ok: true };
  });

  createWindow();

  // Auto-updater (GitHub Releases: VTsesak/magazyn-pro)
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  const sendUpdate = (payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('updater:event', payload);
  };
  autoUpdater.on('checking-for-update', () => sendUpdate({ status: 'checking' }));
  autoUpdater.on('update-available', (info) => sendUpdate({ status: 'available', version: info.version, releaseNotes: info.releaseNotes }));
  autoUpdater.on('update-not-available', (info) => sendUpdate({ status: 'up-to-date', version: info?.version || app.getVersion() }));
  autoUpdater.on('download-progress', (p) => sendUpdate({ status: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (info) => sendUpdate({ status: 'downloaded', version: info.version }));
  autoUpdater.on('error', (err) => sendUpdate({ status: 'error', message: err?.message || 'Update check failed' }));

  ipcMain.handle('updater:version', () => app.getVersion());
  ipcMain.handle('updater:check', async () => {
    try {
      if (!app.isPackaged) return { ok: true, status: 'dev', version: app.getVersion() };
      const res = await autoUpdater.checkForUpdates();
      return { ok: true, version: res?.updateInfo?.version || app.getVersion() };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });
  ipcMain.handle('updater:download', async () => {
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });
  ipcMain.handle('updater:install', () => {
    setImmediate(() => autoUpdater.quitAndInstall(false, true));
    return { ok: true };
  });

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => {
  if (storeDb) storeDb.close();
  if (process.platform !== 'darwin') app.quit();
});
