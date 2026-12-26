import { Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import {
  fetchPendingInvoices,
  fetchProducts,
  fetchSettings,
  markInvoiceSyncStatus,
  markProductSynced,
} from "@/src/db/sqlite";

let isSyncing = false;

export async function syncAllPending(): Promise<{
  syncedInvoices: number;
  failedInvoices: number;
  error?: string;
}> {
  if (isSyncing) return { syncedInvoices: 0, failedInvoices: 0 };

  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { syncedInvoices: 0, failedInvoices: 0, error: "You appear to be offline." };
    }
  } else {
    const net = await NetInfo.fetch();
    if (!net.isConnected) {
      return { syncedInvoices: 0, failedInvoices: 0, error: "No internet connection." };
    }
  }

  isSyncing = true;
  let syncedInvoices = 0;
  let failedInvoices = 0;
  let lastError: string | undefined;

  try {
    const settings = await fetchSettings();
    const baseUrl = settings.api_base_url.replace(/\/+$/, "");

    // 1. Sync pending products
    const allProducts = await fetchProducts("", null);
    for (const p of allProducts) {
      if (p.sync_status !== "pending") continue;
      try {
        const res = await fetch(`${baseUrl}/api/products`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: p.id,
            name: p.name,
            category_id: p.category_id,
            selling_price: p.selling_price,
            unit: p.unit,
            is_active: p.is_active === 1,
          }),
        });
        if (res.ok) {
          let remoteUrl: string | null = null;
          if (p.local_image_uri) {
            const form = new FormData();
            if (Platform.OS === "web") {
              const blobResp = await fetch(p.local_image_uri);
              const blob = await blobResp.blob();
              form.append("file", blob, `${p.id}.jpg`);
            } else {
              form.append("file", {
                uri: p.local_image_uri,
                name: `${p.id}.jpg`,
                type: "image/jpeg",
              } as unknown as Blob);
            }
            const imgRes = await fetch(`${baseUrl}/api/products/${p.id}/image`, {
              method: "POST",
              body: form,
            });
            if (imgRes.ok) {
              const imgData = await imgRes.json();
              remoteUrl = imgData.image_url ?? null;
            }
          }
          await markProductSynced(p.id, remoteUrl);
        }
      } catch {
        // Retry on next sync cycle
      }
    }

    // 2. Sync pending invoices idempotently
    const pending = await fetchPendingInvoices();
    if (pending.length > 0) {
      const payload = {
        invoices: pending.map((inv) => ({
          client_invoice_id: inv.client_invoice_id,
          invoice_number: inv.invoice_number,
          invoice_date: inv.invoice_date,
          customer_id: inv.customer_id,
          customer_name: inv.customer_name,
          customer_phone: inv.customer_phone,
          customer_address: inv.customer_address,
          subtotal: inv.subtotal,
          total_quantity: inv.total_quantity,
          tax_type: inv.tax_type,
          gst_rate: inv.gst_rate,
          cgst_amount: inv.cgst_amount,
          sgst_amount: inv.sgst_amount,
          igst_amount: inv.igst_amount,
          round_off_enabled: inv.round_off_enabled,
          round_off_amount: inv.round_off_amount,
          grand_total: inv.grand_total,
          amount_in_words: inv.amount_in_words,
          items: inv.items.map((it) => ({
            product_id: it.product_id,
            sl_no: it.sl_no,
            product_name: it.product_name,
            unit: it.unit,
            quantity: it.quantity,
            rate: it.rate,
            amount: it.amount,
          })),
        })),
      };

      const res = await fetch(`${baseUrl}/api/sync/invoices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        for (const r of data.results || []) {
          const localInv = pending.find((p) => p.client_invoice_id === r.client_invoice_id);
          if (!localInv) continue;
          if (r.status === "created" || r.status === "already_synced") {
            await markInvoiceSyncStatus(localInv.id, "synced", null);
            syncedInvoices += 1;
          } else {
            await markInvoiceSyncStatus(localInv.id, "failed", r.error || "Sync failed");
            failedInvoices += 1;
          }
        }
      } else {
        lastError = `Server returned HTTP ${res.status}`;
        for (const inv of pending) {
          await markInvoiceSyncStatus(inv.id, "failed", `HTTP ${res.status}`);
          failedInvoices += 1;
        }
      }
    }
  } catch (err) {
    lastError = (err as Error)?.message || "Could not reach backend server.";
  } finally {
    isSyncing = false;
  }

  return { syncedInvoices, failedInvoices, error: lastError };
}
