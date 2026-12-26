import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/src/db/seedData";
import type {
  BusinessSettings,
  Category,
  Customer,
  Invoice,
  Product,
  SyncStatus,
  TaxType,
} from "@/src/types";

const STORAGE_KEY = "ajay_traders_web_db_v1";

interface WebDbState {
  categories: Category[];
  products: Product[];
  customers: Customer[];
  invoices: Invoice[];
  settings: BusinessSettings;
}

const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || "https://ajay-traders.onrender.com";

function loadState(): WebDbState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WebDbState;
      const isHosted =
        typeof window !== "undefined" &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1";
      if (
        isHosted &&
        (!parsed.settings?.api_base_url ||
          parsed.settings.api_base_url.includes("localhost") ||
          parsed.settings.api_base_url.includes("127.0.0.1") ||
          parsed.settings.api_base_url.includes("10.0.2.2"))
      ) {
        parsed.settings.api_base_url = DEFAULT_API_BASE_URL;
        saveState(parsed);
      }
      return parsed;
    }
  } catch {
    // Ignore parse errors
  }
  const now = new Date().toISOString();
  const catMap = new Map<number, string>(INITIAL_CATEGORIES.map((c) => [c.id, c.name]));
  const initial: WebDbState = {
    categories: INITIAL_CATEGORIES.map((c) => ({ ...c })),
    products: INITIAL_PRODUCTS.map((p) => ({
      id: p.id,
      name: p.name,
      category_id: p.category_id,
      category_name: catMap.get(p.category_id) || "",
      selling_price: null,
      unit: p.unit,
      local_image_uri: null,
      remote_image_url: null,
      is_active: 1,
      sync_status: "pending",
      created_at: now,
      updated_at: now,
    })),
    customers: [],
    invoices: [],
    settings: {
      business_name: "Ajay Traders",
      tagline: "Wholesale & Distribution",
      address: "No. 12, Market Street, Thanjavur - 613001",
      phone: "+91 98765 43210",
      gstin: "",
      default_gst_rate: 18,
      default_tax_type: "CGST_SGST",
      invoice_prefix: "AT-",
      next_invoice_seq: 1,
      api_base_url: DEFAULT_API_BASE_URL,
    },
  };
  saveState(initial);
  return initial;
}

function saveState(state: WebDbState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export async function getDb(): Promise<null> {
  loadState();
  return null;
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function fetchCategories(): Promise<Category[]> {
  return loadState().categories;
}

export async function fetchProducts(search = "", categoryId: number | null = null): Promise<Product[]> {
  const state = loadState();
  return state.products
    .filter((p) => p.is_active === 1)
    .filter((p) => (categoryId !== null ? p.category_id === categoryId : true))
    .filter((p) => (search.trim() ? p.name.toLowerCase().includes(search.trim().toLowerCase()) : true));
}

export async function upsertProduct(input: {
  id?: string;
  name: string;
  category_id: number;
  selling_price: number | null;
  unit: string;
  local_image_uri?: string | null;
}): Promise<Product> {
  const state = loadState();
  const now = new Date().toISOString();
  const catName = state.categories.find((c) => c.id === input.category_id)?.name || "";
  const id = input.id || makeId("prod");
  const idx = state.products.findIndex((p) => p.id === id);

  let saved: Product;
  if (idx >= 0) {
    const existing = state.products[idx];
    saved = {
      ...existing,
      name: input.name.trim(),
      category_id: input.category_id,
      category_name: catName,
      selling_price: input.selling_price,
      unit: input.unit.trim() || "Pcs",
      local_image_uri:
        input.local_image_uri !== undefined ? input.local_image_uri : existing.local_image_uri,
      sync_status: "pending",
      updated_at: now,
    };
    state.products[idx] = saved;
  } else {
    saved = {
      id,
      name: input.name.trim(),
      category_id: input.category_id,
      category_name: catName,
      selling_price: input.selling_price,
      unit: input.unit.trim() || "Pcs",
      local_image_uri: input.local_image_uri ?? null,
      remote_image_url: null,
      is_active: 1,
      sync_status: "pending",
      created_at: now,
      updated_at: now,
    };
    state.products.push(saved);
  }
  saveState(state);
  return saved;
}

export async function softDeleteProduct(id: string): Promise<void> {
  const state = loadState();
  const idx = state.products.findIndex((p) => p.id === id);
  if (idx >= 0) {
    state.products[idx].is_active = 0;
    state.products[idx].sync_status = "pending";
    state.products[idx].updated_at = new Date().toISOString();
    saveState(state);
  }
}

export async function markProductSynced(id: string, remoteImageUrl?: string | null): Promise<void> {
  const state = loadState();
  const idx = state.products.findIndex((p) => p.id === id);
  if (idx >= 0) {
    state.products[idx].sync_status = "synced";
    if (remoteImageUrl) state.products[idx].remote_image_url = remoteImageUrl;
    saveState(state);
  }
}

export async function fetchCustomers(search = ""): Promise<Customer[]> {
  const state = loadState();
  if (!search.trim()) return state.customers;
  const term = search.trim().toLowerCase();
  return state.customers.filter(
    (c) => c.name.toLowerCase().includes(term) || (c.phone || "").toLowerCase().includes(term)
  );
}

export async function saveCustomer(input: {
  id?: string;
  name: string;
  phone?: string | null;
  address?: string | null;
}): Promise<Customer> {
  const state = loadState();
  const now = new Date().toISOString();
  const id = input.id || makeId("cust");
  const cust: Customer = {
    id,
    name: input.name.trim(),
    phone: input.phone ?? null,
    address: input.address ?? null,
    created_at: now,
    updated_at: now,
  };
  const idx = state.customers.findIndex((c) => c.id === id);
  if (idx >= 0) state.customers[idx] = cust;
  else state.customers.push(cust);
  saveState(state);
  return cust;
}

export async function fetchSettings(): Promise<BusinessSettings> {
  return loadState().settings;
}

export async function updateSettings(patch: Partial<BusinessSettings>): Promise<BusinessSettings> {
  const state = loadState();
  state.settings = { ...state.settings, ...patch };
  saveState(state);
  return state.settings;
}

export async function generateNextInvoiceNumber(): Promise<string> {
  const s = await fetchSettings();
  return `${s.invoice_prefix}${String(s.next_invoice_seq).padStart(6, "0")}`;
}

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
  const state = loadState();
  const invoiceId = makeId("inv");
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

  const latest = loadState();
  const invoice: Invoice = {
    id: invoiceId,
    client_invoice_id: makeId("cli"),
    invoice_number: input.invoice_number,
    invoice_date: input.invoice_date,
    customer_id: customerId,
    customer_name: input.customer_name || "Walk-in Customer",
    customer_phone: input.customer_phone,
    customer_address: input.customer_address,
    subtotal: input.subtotal,
    total_quantity: input.total_quantity,
    tax_type: input.tax_type,
    gst_rate: input.gst_rate,
    cgst_amount: input.cgst_amount,
    sgst_amount: input.sgst_amount,
    igst_amount: input.igst_amount,
    round_off_enabled: input.round_off_enabled,
    round_off_amount: input.round_off_amount,
    grand_total: input.grand_total,
    amount_in_words: input.amount_in_words,
    sync_status: "pending",
    sync_error: null,
    created_at: now,
    items: input.items.map((it) => ({
      ...it,
      id: makeId("item"),
      invoice_id: invoiceId,
    })),
  };

  latest.invoices.unshift(invoice);
  latest.settings.next_invoice_seq += 1;
  saveState(latest);
  return invoice;
}

export async function fetchInvoices(
  search = "",
  dateFilter: "all" | "today" | "week" | "month" = "all"
): Promise<Invoice[]> {
  const state = loadState();
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startWeek = now.getTime() - 7 * 86400000;
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  return state.invoices.filter((inv) => {
    if (search.trim()) {
      const term = search.trim().toLowerCase();
      if (
        !inv.invoice_number.toLowerCase().includes(term) &&
        !inv.customer_name.toLowerCase().includes(term)
      ) {
        return false;
      }
    }
    const t = new Date(inv.invoice_date).getTime();
    if (dateFilter === "today" && t < startToday) return false;
    if (dateFilter === "week" && t < startWeek) return false;
    if (dateFilter === "month" && t < startMonth) return false;
    return true;
  });
}

export async function fetchInvoiceById(id: string): Promise<Invoice | null> {
  return loadState().invoices.find((i) => i.id === id) || null;
}

export async function fetchPendingInvoices(): Promise<Invoice[]> {
  return loadState().invoices.filter((i) => i.sync_status !== "synced");
}

export async function markInvoiceSyncStatus(
  id: string,
  status: SyncStatus,
  error: string | null = null
): Promise<void> {
  const state = loadState();
  const idx = state.invoices.findIndex((i) => i.id === id);
  if (idx >= 0) {
    state.invoices[idx].sync_status = status;
    state.invoices[idx].sync_error = error;
    saveState(state);
  }
}

export async function fetchDashboardStats() {
  const state = loadState();
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todaySales = state.invoices
    .filter((i) => new Date(i.invoice_date).getTime() >= startToday)
    .reduce((acc, i) => acc + i.grand_total, 0);

  return {
    todaySales,
    totalInvoices: state.invoices.length,
    totalProducts: state.products.filter((p) => p.is_active === 1).length,
    totalCustomers: state.customers.length,
    pendingSyncCount: state.invoices.filter((i) => i.sync_status !== "synced").length,
  };
}
