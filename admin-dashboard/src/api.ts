const DEFAULT_API =
  typeof window !== "undefined" &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1"
    ? "https://ajay-traders.onrender.com"
    : "http://localhost:8000";
const API_BASE = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API).replace(/\/+$/, "");

export function getToken(): string | null {
  return localStorage.getItem("ajay_admin_token");
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem("ajay_admin_token", token);
  else localStorage.removeItem("ajay_admin_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    setToken(null);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  baseUrl: API_BASE,
  login: (username: string, password: string) =>
    request<{ access_token: string; username: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  getSummary: () =>
    request<{
      total_sales: string;
      today_sales: string;
      total_invoices: number;
      total_customers: number;
      total_products: number;
      synced_invoices: number;
      failed_sync_events: number;
    }>("/api/reports/summary"),
  getSalesReport: (period: "daily" | "weekly" | "monthly") =>
    request<{ label: string; total_sales: number; invoice_count: number }[]>(
      `/api/reports/sales?period=${period}`
    ),
  triggerDiscordSummary: (period: "daily" | "weekly") =>
    request<{ sent: boolean; reference_id: string }>(`/api/reports/discord-summary?period=${period}`, {
      method: "POST",
    }),
  getInvoices: (params: { search?: string; date_from?: string; date_to?: string; customer_id?: string }) => {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.date_from) q.set("date_from", new Date(params.date_from).toISOString());
    if (params.date_to) q.set("date_to", new Date(`${params.date_to}T23:59:59`).toISOString());
    if (params.customer_id) q.set("customer_id", params.customer_id);
    return request<any[]>(`/api/invoices?${q.toString()}`);
  },
  getCategories: () => request<{ id: number; name: string; display_order: number }[]>("/api/categories"),
  getProducts: (search = "", categoryId?: number) => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (categoryId) q.set("category_id", String(categoryId));
    return request<any[]>(`/api/products?${q.toString()}`);
  },
  createProduct: (payload: any) =>
    request<any>("/api/products", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id: string, payload: any) =>
    request<any>(`/api/products/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteProduct: (id: string) => request<void>(`/api/products/${id}`, { method: "DELETE" }),
  getCustomers: (search = "") =>
    request<any[]>(`/api/customers${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  getSyncEvents: () => request<any[]>("/api/sync/events"),
};

export function formatINR(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(num);
}
