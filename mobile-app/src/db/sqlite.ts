import * as SQLite from "expo-sqlite";
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/src/db/seedData";
import type {
  BusinessSettings,
  Category,
  Customer,
  Invoice,
  InvoiceItem,
  Product,
  SyncStatus,
  TaxType,
} from "@/src/types";

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  dbInstance = await SQLite.openDatabaseAsync("ajay_traders_billing.db");
  await initSchemaAndSeed(dbInstance);
  return dbInstance;
}

async function initSchemaAndSeed(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      selling_price REAL,
      unit TEXT NOT NULL DEFAULT 'Pcs',
      local_image_uri TEXT,
      remote_image_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      sync_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      client_invoice_id TEXT NOT NULL UNIQUE,
      invoice_number TEXT NOT NULL UNIQUE,
      invoice_date TEXT NOT NULL,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT,
      customer_address TEXT,
      subtotal REAL NOT NULL,
      total_quantity INTEGER NOT NULL,
      tax_type TEXT NOT NULL,
      gst_rate REAL NOT NULL,
      cgst_amount REAL NOT NULL,
      sgst_amount REAL NOT NULL,
      igst_amount REAL NOT NULL,
      round_off_enabled INTEGER NOT NULL,
      round_off_amount REAL NOT NULL,
      grand_total REAL NOT NULL,
      amount_in_words TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending',
      sync_error TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL,
      product_id TEXT,
      sl_no INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      unit TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      rate REAL NOT NULL,
      amount REAL NOT NULL,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      business_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      gstin TEXT NOT NULL DEFAULT '',
      default_gst_rate REAL NOT NULL DEFAULT 18,
      default_tax_type TEXT NOT NULL DEFAULT 'CGST_SGST',
      invoice_prefix TEXT NOT NULL DEFAULT 'AT-',
      next_invoice_seq INTEGER NOT NULL DEFAULT 1,
      api_base_url TEXT NOT NULL DEFAULT 'http://10.0.2.2:8000'
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  for (const cat of INITIAL_CATEGORIES) {
    await db.runAsync(
      "INSERT OR IGNORE INTO categories (id, name, display_order) VALUES (?, ?, ?)",
      cat.id,
      cat.name,
      cat.display_order
    );
  }

  await db.runAsync(
    `INSERT OR IGNORE INTO settings (
      id, business_name, tagline, address, phone, gstin,
      default_gst_rate, default_tax_type, invoice_prefix, next_invoice_seq, api_base_url
    ) VALUES (1, 'Ajay Traders', 'Wholesale & Distribution', 'No. 12, Market Street, Thanjavur - 613001', '+91 98765 43210', '', 18, 'CGST_SGST', 'AT-', 1, 'http://10.0.2.2:8000')`
  );

  // Seed initial 50 products ONLY once (never overwrite or reset after user edits!)
  const seeded = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_meta WHERE key = 'products_seeded_v1'"
  );
  if (!seeded) {
    const now = new Date().toISOString();
    await db.withTransactionAsync(async () => {
      for (const p of INITIAL_PRODUCTS) {
        await db.runAsync(
          `INSERT OR IGNORE INTO products (
            id, name, category_id, selling_price, unit, local_image_uri, remote_image_url,
            is_active, sync_status, created_at, updated_at
          ) VALUES (?, ?, ?, NULL, ?, NULL, NULL, 1, 'pending', ?, ?)`,
          p.id,
          p.name,
          p.category_id,
          p.unit,
          now,
          now
        );
      }
      await db.runAsync(
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('products_seeded_v1', 'true')"
      );
    });
  }
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- Categories & Products ----------
export async function fetchCategories(): Promise<Category[]> {
  const db = await getDb();
  return db.getAllAsync<Category>("SELECT * FROM categories ORDER BY display_order ASC, id ASC");
}

export async function fetchProducts(search = "", categoryId: number | null = null): Promise<Product[]> {
  const db = await getDb();
  const clauses: string[] = ["p.is_active = 1"];
  const params: (string | number)[] = [];
  if (categoryId !== null) {
    clauses.push("p.category_id = ?");
    params.push(categoryId);
  }
  if (search.trim()) {
    clauses.push("p.name LIKE ?");
    params.push(`%${search.trim()}%`);
  }
  const sql = `
    SELECT p.*, c.name AS category_name
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE ${clauses.join(" AND ")}
    ORDER BY p.category_id ASC, p.name ASC
  `;
  return db.getAllAsync<Product>(sql, ...params);
}

export async function upsertProduct(input: {
  id?: string;
  name: string;
  category_id: number;
  selling_price: number | null;
  unit: string;
  local_image_uri?: string | null;
}): Promise<Product> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id || makeId("prod");

  const existing = await db.getFirstAsync<Product>("SELECT * FROM products WHERE id = ?", id);
  if (existing) {
    await db.runAsync(
      `UPDATE products
       SET name = ?, category_id = ?, selling_price = ?, unit = ?,
           local_image_uri = ?, sync_status = 'pending', updated_at = ?
       WHERE id = ?`,
      input.name.trim(),
      input.category_id,
      input.selling_price,
      input.unit.trim() || "Pcs",
      input.local_image_uri !== undefined ? input.local_image_uri : existing.local_image_uri,
      now,
      id
    );
  } else {
    await db.runAsync(
      `INSERT INTO products (
        id, name, category_id, selling_price, unit, local_image_uri, remote_image_url,
        is_active, sync_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1, 'pending', ?, ?)`,
      id,
      input.name.trim(),
      input.category_id,
      input.selling_price,
      input.unit.trim() || "Pcs",
      input.local_image_uri ?? null,
      now,
      now
    );
  }

  const saved = await db.getFirstAsync<Product>(
    `SELECT p.*, c.name AS category_name
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE p.id = ?`,
    id
  );
  if (!saved) throw new Error("Failed to save product");
  return saved;
}

export async function softDeleteProduct(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "UPDATE products SET is_active = 0, sync_status = 'pending', updated_at = ? WHERE id = ?",
    new Date().toISOString(),
    id
  );
}

export async function markProductSynced(id: string, remoteImageUrl?: string | null): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "UPDATE products SET sync_status = 'synced', remote_image_url = COALESCE(?, remote_image_url) WHERE id = ?",
    remoteImageUrl ?? null,
    id
  );
}

// ---------- Customers ----------
export async function fetchCustomers(search = ""): Promise<Customer[]> {
  const db = await getDb();
  if (search.trim()) {
    const term = `%${search.trim()}%`;
    return db.getAllAsync<Customer>(
      "SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? ORDER BY name ASC",
      term,
      term
    );
  }
  return db.getAllAsync<Customer>("SELECT * FROM customers ORDER BY name ASC");
}

export async function saveCustomer(input: {
  id?: string;
  name: string;
  phone?: string | null;
  address?: string | null;
}): Promise<Customer> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = input.id || makeId("cust");
  const existing = await db.getFirstAsync<Customer>("SELECT * FROM customers WHERE id = ?", id);
  if (existing) {
    await db.runAsync(
      "UPDATE customers SET name = ?, phone = ?, address = ?, updated_at = ? WHERE id = ?",
      input.name.trim(),
      input.phone ?? null,
      input.address ?? null,
      now,
      id
    );
  } else {
    await db.runAsync(
      "INSERT INTO customers (id, name, phone, address, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      id,
      input.name.trim(),
      input.phone ?? null,
      input.address ?? null,
      now,
      now
    );
  }
  const saved = await db.getFirstAsync<Customer>("SELECT * FROM customers WHERE id = ?", id);
  if (!saved) throw new Error("Failed to save customer");
  return saved;
}

// ---------- Settings ----------
export async function fetchSettings(): Promise<BusinessSettings> {
  const db = await getDb();
  const row = await db.getFirstAsync<BusinessSettings>("SELECT * FROM settings WHERE id = 1");
  if (!row) throw new Error("Settings row missing");
  return row;
}

export async function updateSettings(patch: Partial<BusinessSettings>): Promise<BusinessSettings> {
  const db = await getDb();
  const current = await fetchSettings();
  const merged = { ...current, ...patch };
  await db.runAsync(
    `UPDATE settings
     SET business_name = ?, tagline = ?, address = ?, phone = ?, gstin = ?,
         default_gst_rate = ?, default_tax_type = ?, invoice_prefix = ?,
         next_invoice_seq = ?, api_base_url = ?
     WHERE id = 1`,
    merged.business_name,
    merged.tagline,
    merged.address,
    merged.phone,
    merged.gstin,
    merged.default_gst_rate,
    merged.default_tax_type,
    merged.invoice_prefix,
    merged.next_invoice_seq,
    merged.api_base_url
  );
  return fetchSettings();
}

export async function generateNextInvoiceNumber(): Promise<string> {
  const settings = await fetchSettings();
  return `${settings.invoice_prefix}${String(settings.next_invoice_seq).padStart(6, "0")}`;
}

// ---------- Invoices ----------
export async function createInvoiceLocal(input: {
  invoice_number: string;
  invoice_date: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  customer_address: string | null;
  subtotal: number;
  total_quantity: number;
  tax_type: TaxType;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  round_off_enabled: boolean;
  round_off_amount: number;
  grand_total: number;
  amount_in_words: string;
  items: {
    product_id: string | null;
    sl_no: number;
    product_name: string;
    unit: string;
    quantity: number;
    rate: number;
    amount: number;
  }[];
}): Promise<Invoice> {
  const db = await getDb();
  const invoiceId = makeId("inv");
  const clientInvoiceId = makeId("cli");
  const now = new Date().toISOString();

  let customerId = input.customer_id;
  if (!customerId && input.customer_name.trim() && input.customer_name.trim() !== "Walk-in Customer") {
    const cust = await saveCustomer({
      name: input.customer_name,
      phone: input.customer_phone,
      address: input.customer_address,
    });
    customerId = cust.id;
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO invoices (
        id, client_invoice_id, invoice_number, invoice_date,
        customer_id, customer_name, customer_phone, customer_address,
        subtotal, total_quantity, tax_type, gst_rate,
        cgst_amount, sgst_amount, igst_amount,
        round_off_enabled, round_off_amount, grand_total, amount_in_words,
        sync_status, sync_error, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?)`,
      invoiceId,
      clientInvoiceId,
      input.invoice_number,
      input.invoice_date,
      customerId,
      input.customer_name || "Walk-in Customer",
      input.customer_phone,
      input.customer_address,
      input.subtotal,
      input.total_quantity,
      input.tax_type,
      input.gst_rate,
      input.cgst_amount,
      input.sgst_amount,
      input.igst_amount,
      input.round_off_enabled ? 1 : 0,
      input.round_off_amount,
      input.grand_total,
      input.amount_in_words,
      now
    );

    for (const item of input.items) {
      await db.runAsync(
        `INSERT INTO invoice_items (
          id, invoice_id, product_id, sl_no, product_name, unit, quantity, rate, amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        makeId("item"),
        invoiceId,
        item.product_id,
        item.sl_no,
        item.product_name,
        item.unit,
        item.quantity,
        item.rate,
        item.amount
      );
    }

    await db.runAsync("UPDATE settings SET next_invoice_seq = next_invoice_seq + 1 WHERE id = 1");
  });

  const saved = await fetchInvoiceById(invoiceId);
  if (!saved) throw new Error("Failed to load saved invoice");
  return saved;
}

export async function fetchInvoices(search = "", dateFilter: "all" | "today" | "week" | "month" = "all"): Promise<Invoice[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const params: string[] = [];

  if (search.trim()) {
    const term = `%${search.trim()}%`;
    clauses.push("(invoice_number LIKE ? OR customer_name LIKE ?)");
    params.push(term, term);
  }
  const now = new Date();
  if (dateFilter === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    clauses.push("invoice_date >= ?");
    params.push(start);
  } else if (dateFilter === "week") {
    const start = new Date(now.getTime() - 7 * 86400000).toISOString();
    clauses.push("invoice_date >= ?");
    params.push(start);
  } else if (dateFilter === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    clauses.push("invoice_date >= ?");
    params.push(start);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await db.getAllAsync<Omit<Invoice, "items" | "round_off_enabled"> & { round_off_enabled: number }>(
    `SELECT * FROM invoices ${where} ORDER BY invoice_date DESC, created_at DESC`,
    ...params
  );

  return rows.map((r) => ({
    ...r,
    round_off_enabled: Boolean(r.round_off_enabled),
    items: [],
  }));
}

export async function fetchInvoiceById(id: string): Promise<Invoice | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Omit<Invoice, "items" | "round_off_enabled"> & { round_off_enabled: number }>(
    "SELECT * FROM invoices WHERE id = ?",
    id
  );
  if (!row) return null;
  const items = await db.getAllAsync<InvoiceItem>(
    "SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sl_no ASC",
    id
  );
  return {
    ...row,
    round_off_enabled: Boolean(row.round_off_enabled),
    items,
  };
}

export async function fetchPendingInvoices(): Promise<Invoice[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Omit<Invoice, "items" | "round_off_enabled"> & { round_off_enabled: number }>(
    "SELECT * FROM invoices WHERE sync_status != 'synced' ORDER BY created_at ASC"
  );
  const result: Invoice[] = [];
  for (const row of rows) {
    const items = await db.getAllAsync<InvoiceItem>(
      "SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sl_no ASC",
      row.id
    );
    result.push({ ...row, round_off_enabled: Boolean(row.round_off_enabled), items });
  }
  return result;
}

export async function markInvoiceSyncStatus(id: string, status: SyncStatus, error: string | null = null): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE invoices SET sync_status = ?, sync_error = ? WHERE id = ?", status, error, id);
}

export async function fetchDashboardStats(): Promise<{
  todaySales: number;
  totalInvoices: number;
  totalProducts: number;
  totalCustomers: number;
  pendingSyncCount: number;
}> {
  const db = await getDb();
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  const todayRow = await db.getFirstAsync<{ total: number }>(
    "SELECT COALESCE(SUM(grand_total), 0) AS total FROM invoices WHERE invoice_date >= ?",
    startOfDay
  );
  const invCount = await db.getFirstAsync<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM invoices");
  const prodCount = await db.getFirstAsync<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1");
  const custCount = await db.getFirstAsync<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM customers");
  const pendingCount = await db.getFirstAsync<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM invoices WHERE sync_status != 'synced'"
  );

  return {
    todaySales: Number(todayRow?.total ?? 0),
    totalInvoices: Number(invCount?.cnt ?? 0),
    totalProducts: Number(prodCount?.cnt ?? 0),
    totalCustomers: Number(custCount?.cnt ?? 0),
    pendingSyncCount: Number(pendingCount?.cnt ?? 0),
  };
}
