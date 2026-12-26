import { FormEvent, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileText,
  LogOut,
  Package,
  RefreshCw,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, formatINR, getToken, setToken } from "./api";

type Tab = "overview" | "invoices" | "products" | "customers" | "sync";

export default function App() {
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState<Tab>("overview");
  const [summary, setSummary] = useState<any>(null);
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [salesData, setSalesData] = useState<any[]>([]);

  const [invoices, setInvoices] = useState<any[]>([]);
  const [invSearch, setInvSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);

  const [categories, setCategories] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [prodSearch, setProdSearch] = useState("");
  const [prodCat, setProdCat] = useState<number | undefined>();
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [newProdModal, setNewProdModal] = useState(false);
  const [prodForm, setProdForm] = useState({ name: "", category_id: 1, selling_price: "", unit: "Pcs" });

  const [customers, setCustomers] = useState<any[]>([]);
  const [syncEvents, setSyncEvents] = useState<any[]>([]);
  const [toast, setToast] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const loadAll = async () => {
    try {
      const [sum, sales, invs, cats, prods, custs, syncs] = await Promise.all([
        api.getSummary(),
        api.getSalesReport(period),
        api.getInvoices({ search: invSearch, date_from: dateFrom, date_to: dateTo }),
        api.getCategories(),
        api.getProducts(prodSearch, prodCat),
        api.getCustomers(),
        api.getSyncEvents(),
      ]);
      setSummary(sum);
      setSalesData(sales);
      setInvoices(invs);
      setCategories(cats);
      setProducts(prods);
      setCustomers(custs);
      setSyncEvents(syncs);
    } catch (err) {
      if ((err as Error).message === "Unauthorized") setAuthed(false);
    }
  };

  useEffect(() => {
    if (authed) loadAll();
  }, [authed, period]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await api.login(username, password);
      setToken(res.access_token);
      setAuthed(true);
    } catch (err) {
      setLoginError((err as Error).message);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: prodForm.name,
      category_id: Number(prodForm.category_id),
      selling_price: prodForm.selling_price === "" ? null : Number(prodForm.selling_price),
      unit: prodForm.unit || "Pcs",
    };
    if (editingProduct) {
      await api.updateProduct(editingProduct.id, payload);
      notify("Product updated");
    } else {
      await api.createProduct(payload);
      notify("Product created");
    }
    setEditingProduct(null);
    setNewProdModal(false);
    loadAll();
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-[#142B55] flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="bg-white rounded-2xl p-8 w-full max-w-md shadow-xl">
          <h1 className="text-2xl font-bold text-[#142B55]">Ajay Traders</h1>
          <p className="text-sm text-slate-500 mb-6">Creator Admin Dashboard Login</p>

          {loginError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3 mb-4">
              {loginError}
            </div>
          )}

          <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
            required
          />

          <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 mb-6 text-sm"
            required
          />

          <button
            type="submit"
            className="w-full bg-[#142B55] hover:bg-[#1d3b73] text-white font-semibold py-3 rounded-xl text-sm"
          >
            Sign In
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F5F7FB]">
      {/* Sidebar */}
      <aside className="w-64 bg-[#142B55] text-white flex flex-col justify-between p-5">
        <div>
          <div className="mb-8">
            <h1 className="text-xl font-bold">Ajay Traders</h1>
            <p className="text-xs text-blue-200">Creator Admin Console</p>
          </div>
          <nav className="space-y-1.5">
            {[
              { id: "overview", label: "Overview & Reports", icon: BarChart3 },
              { id: "invoices", label: "Invoices", icon: FileText },
              { id: "products", label: "Products", icon: Package },
              { id: "customers", label: "Customers", icon: Users },
              { id: "sync", label: "Sync Monitor", icon: RefreshCw },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as Tab)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    tab === item.id ? "bg-[#2563EB] text-white" : "text-blue-100 hover:bg-white/10"
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={() => {
            setToken(null);
            setAuthed(false);
          }}
          className="flex items-center gap-2 text-blue-200 hover:text-white text-sm px-3 py-2"
        >
          <LogOut size={16} /> Sign Out
        </button>
      </aside>

      {/* Main */}
      <main className="flex-1 p-6 overflow-y-auto">
        {toast && (
          <div className="fixed top-4 right-4 bg-[#142B55] text-white px-4 py-2.5 rounded-xl shadow-lg text-sm z-50">
            {toast}
          </div>
        )}

        {tab === "overview" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-900">Dashboard Overview</h2>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    const r = await api.triggerDiscordSummary("daily");
                    notify(r.sent ? "Daily summary sent to Discord" : "Discord webhook not configured or already sent");
                  }}
                  className="bg-white border border-slate-300 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50"
                >
                  <Send size={14} /> Send Daily Summary
                </button>
                <button
                  onClick={async () => {
                    const r = await api.triggerDiscordSummary("weekly");
                    notify(r.sent ? "Weekly summary sent to Discord" : "Discord webhook not configured or already sent");
                  }}
                  className="bg-[#142B55] text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Send size={14} /> Send Weekly Summary
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold">Total Sales</p>
                <p className="text-2xl font-bold text-[#142B55] mt-1">{formatINR(summary?.total_sales ?? 0)}</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold">Total Invoices</p>
                <p className="text-2xl font-bold text-[#142B55] mt-1">{summary?.total_invoices ?? 0}</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold">Total Customers</p>
                <p className="text-2xl font-bold text-[#142B55] mt-1">{summary?.total_customers ?? 0}</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold">Active Products</p>
                <p className="text-2xl font-bold text-[#142B55] mt-1">{summary?.total_products ?? 0}</p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900">Sales Reports</h3>
                <div className="flex gap-2">
                  {(["daily", "weekly", "monthly"] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                        period === p ? "bg-[#142B55] text-white" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={salesData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v: any) => formatINR(v)} />
                    <Bar dataKey="total_sales" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {tab === "invoices" && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Synchronized Invoices</h2>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap gap-3 items-center">
              <div className="flex items-center bg-slate-100 rounded-xl px-3 py-2 flex-1 min-w-[220px]">
                <Search size={16} className="text-slate-400 mr-2" />
                <input
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Search invoice no. or customer..."
                  className="bg-transparent text-sm flex-1 outline-none"
                />
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
              />
              <button
                onClick={loadAll}
                className="bg-[#142B55] text-white px-4 py-2 rounded-xl text-sm font-semibold"
              >
                Filter
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left">
                  <tr>
                    <th className="p-3.5 font-semibold">Invoice No.</th>
                    <th className="p-3.5 font-semibold">Date</th>
                    <th className="p-3.5 font-semibold">Customer</th>
                    <th className="p-3.5 font-semibold text-right">Subtotal</th>
                    <th className="p-3.5 font-semibold text-right">GST</th>
                    <th className="p-3.5 font-semibold text-right">Grand Total</th>
                    <th className="p-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const gstSum =
                      Number(inv.cgst_amount) + Number(inv.sgst_amount) + Number(inv.igst_amount);
                    return (
                      <tr key={inv.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3.5 font-bold text-[#142B55]">{inv.invoice_number}</td>
                        <td className="p-3.5 text-slate-600">
                          {new Date(inv.invoice_date).toLocaleDateString("en-IN")}
                        </td>
                        <td className="p-3.5">{inv.customer_name}</td>
                        <td className="p-3.5 text-right">{formatINR(inv.subtotal)}</td>
                        <td className="p-3.5 text-right">{formatINR(gstSum)}</td>
                        <td className="p-3.5 text-right font-bold">{formatINR(inv.grand_total)}</td>
                        <td className="p-3.5 text-right space-x-2">
                          <button
                            onClick={() => setSelectedInvoice(inv)}
                            className="text-[#2563EB] font-semibold hover:underline"
                          >
                            View
                          </button>
                          <a
                            href={`${api.baseUrl}/api/invoices/${inv.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#142B55] font-semibold hover:underline"
                          >
                            <Download size={14} /> PDF
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "products" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-900">Product Catalogue ({products.length})</h2>
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setProdForm({ name: "", category_id: 1, selling_price: "", unit: "Pcs" });
                  setNewProdModal(true);
                }}
                className="bg-[#142B55] text-white px-4 py-2 rounded-xl text-sm font-semibold"
              >
                + Add Product
              </button>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex gap-3">
              <input
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search products..."
                className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm flex-1"
              />
              <select
                value={prodCat ?? ""}
                onChange={(e) => setProdCat(e.target.value ? Number(e.target.value) : undefined)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button onClick={loadAll} className="bg-[#2563EB] text-white px-4 py-2 rounded-xl text-sm font-semibold">
                Apply
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left">
                  <tr>
                    <th className="p-3.5 font-semibold">Product Name</th>
                    <th className="p-3.5 font-semibold">Category</th>
                    <th className="p-3.5 font-semibold">Unit</th>
                    <th className="p-3.5 font-semibold text-right">Selling Price</th>
                    <th className="p-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-3.5 font-medium">{p.name}</td>
                      <td className="p-3.5 text-slate-600">{p.category_name}</td>
                      <td className="p-3.5 text-slate-600">{p.unit}</td>
                      <td className="p-3.5 text-right font-semibold">
                        {p.selling_price !== null ? formatINR(p.selling_price) : "Not set"}
                      </td>
                      <td className="p-3.5 text-right space-x-3">
                        <button
                          onClick={() => {
                            setEditingProduct(p);
                            setProdForm({
                              name: p.name,
                              category_id: p.category_id,
                              selling_price: p.selling_price ?? "",
                              unit: p.unit,
                            });
                            setNewProdModal(true);
                          }}
                          className="text-[#2563EB] font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            await api.deleteProduct(p.id);
                            notify("Product removed");
                            loadAll();
                          }}
                          className="text-red-600 font-semibold"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "customers" && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Customers</h2>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left">
                  <tr>
                    <th className="p-3.5 font-semibold">Customer Name</th>
                    <th className="p-3.5 font-semibold">Phone</th>
                    <th className="p-3.5 font-semibold">Address</th>
                    <th className="p-3.5 font-semibold text-right">Invoices</th>
                    <th className="p-3.5 font-semibold text-right">Total Purchases</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id} className="border-b border-slate-100">
                      <td className="p-3.5 font-semibold">{c.name}</td>
                      <td className="p-3.5 text-slate-600">{c.phone || "—"}</td>
                      <td className="p-3.5 text-slate-600">{c.address || "—"}</td>
                      <td className="p-3.5 text-right">{c.invoice_count}</td>
                      <td className="p-3.5 text-right font-bold">{formatINR(c.total_purchases)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "sync" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-900">Sync Monitoring</h2>
              <button
                onClick={loadAll}
                className="bg-[#142B55] text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-3">
                <CheckCircle2 className="text-emerald-600" size={28} />
                <div>
                  <p className="text-xs text-slate-500">Synchronized Invoices</p>
                  <p className="text-2xl font-bold">{summary?.synced_invoices ?? 0}</p>
                </div>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Failed Sync Events</p>
                <p className="text-2xl font-bold text-red-600">{summary?.failed_sync_events ?? 0}</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left">
                  <tr>
                    <th className="p-3.5 font-semibold">Entity</th>
                    <th className="p-3.5 font-semibold">Reference ID</th>
                    <th className="p-3.5 font-semibold">Status</th>
                    <th className="p-3.5 font-semibold">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {syncEvents.map((ev) => (
                    <tr key={ev.id} className="border-b border-slate-100">
                      <td className="p-3.5 capitalize">{ev.entity_type}</td>
                      <td className="p-3.5 font-mono text-xs">{ev.entity_id}</td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            ev.status === "synced"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {ev.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-500">
                        {new Date(ev.created_at).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Invoice Detail Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-[#142B55]">
                Invoice {selectedInvoice.invoice_number}
              </h3>
              <button onClick={() => setSelectedInvoice(null)}>
                <X size={20} />
              </button>
            </div>
            <p className="text-sm mb-3">
              <strong>Customer:</strong> {selectedInvoice.customer_name}
            </p>
            <table className="w-full text-sm border mb-4">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-2 border text-left">#</th>
                  <th className="p-2 border text-left">Item</th>
                  <th className="p-2 border text-right">Qty</th>
                  <th className="p-2 border text-right">Rate</th>
                  <th className="p-2 border text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {selectedInvoice.items?.map((it: any) => (
                  <tr key={it.id}>
                    <td className="p-2 border">{it.sl_no}</td>
                    <td className="p-2 border">{it.product_name}</td>
                    <td className="p-2 border text-right">{it.quantity}</td>
                    <td className="p-2 border text-right">{formatINR(it.rate)}</td>
                    <td className="p-2 border text-right">{formatINR(it.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-right space-y-1 text-sm">
              <div>Subtotal: {formatINR(selectedInvoice.subtotal)}</div>
              {selectedInvoice.tax_type === "IGST" ? (
                <div>IGST ({selectedInvoice.gst_rate}%): {formatINR(selectedInvoice.igst_amount)}</div>
              ) : (
                <>
                  <div>CGST: {formatINR(selectedInvoice.cgst_amount)}</div>
                  <div>SGST: {formatINR(selectedInvoice.sgst_amount)}</div>
                </>
              )}
              <div className="text-lg font-bold text-[#142B55]">
                Grand Total: {formatINR(selectedInvoice.grand_total)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {newProdModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveProduct} className="bg-white rounded-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-[#142B55]">
                {editingProduct ? "Edit Product" : "Add Product"}
              </h3>
              <button type="button" onClick={() => setNewProdModal(false)}>
                <X size={20} />
              </button>
            </div>
            <label className="block text-xs font-semibold mb-1">Product Name</label>
            <input
              value={prodForm.name}
              onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 mb-3 text-sm"
              required
            />
            <label className="block text-xs font-semibold mb-1">Category</label>
            <select
              value={prodForm.category_id}
              onChange={(e) => setProdForm({ ...prodForm, category_id: Number(e.target.value) })}
              className="w-full border rounded-xl px-3 py-2 mb-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Selling Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={prodForm.selling_price}
                  onChange={(e) => setProdForm({ ...prodForm, selling_price: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Unit</label>
                <input
                  value={prodForm.unit}
                  onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button type="submit" className="w-full bg-[#142B55] text-white py-2.5 rounded-xl font-semibold text-sm">
              Save Product
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
