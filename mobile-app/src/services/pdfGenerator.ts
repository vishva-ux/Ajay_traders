import { Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import type { BusinessSettings, Invoice } from "@/src/types";
import { formatINR } from "@/src/utils/currency";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function buildInvoiceHtml(invoice: Invoice, biz: BusinessSettings): string {
  const rowsHtml = invoice.items
    .map(
      (item) => `
      <tr>
        <td style="text-align:center;">${item.sl_no}</td>
        <td>${escapeHtml(item.product_name)}</td>
        <td style="text-align:right;">${item.quantity}</td>
        <td style="text-align:right;">${formatINR(item.rate)}</td>
        <td style="text-align:right;">${formatINR(item.amount)}</td>
      </tr>`
    )
    .join("");

  const gstHalf = (invoice.gst_rate / 2).toFixed(2).replace(/\.00$/, "");
  const gstFull = invoice.gst_rate.toFixed(2).replace(/\.00$/, "");

  const taxRowsHtml =
    invoice.tax_type === "IGST"
      ? `<tr><td colspan="4" class="right-label">IGST (${gstFull}%)</td><td class="right-val">${formatINR(invoice.igst_amount)}</td></tr>`
      : `
        <tr><td colspan="4" class="right-label">CGST (${gstHalf}%)</td><td class="right-val">${formatINR(invoice.cgst_amount)}</td></tr>
        <tr><td colspan="4" class="right-label">SGST (${gstHalf}%)</td><td class="right-val">${formatINR(invoice.sgst_amount)}</td></tr>
      `;

  const roundOffHtml = invoice.round_off_enabled
    ? `<tr><td colspan="4" class="right-label">Round Off</td><td class="right-val">${formatINR(invoice.round_off_amount)}</td></tr>`
    : "";

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: Helvetica, Arial, sans-serif; color: #000000; background: #ffffff; font-size: 12px; margin: 0; padding: 0; }
    .header { text-align: center; margin-bottom: 10px; }
    .header h1 { margin: 0; font-size: 22px; letter-spacing: 0.5px; text-transform: uppercase; }
    .header p { margin: 2px 0; font-size: 11px; color: #222; }
    .badge { border: 1px solid #000; background: #f2f4f7; text-align: center; font-weight: bold; font-size: 13px; padding: 5px; margin-bottom: 8px; }
    .meta-box { border: 1px solid #000; padding: 8px; margin-bottom: 10px; }
    .meta-row { display: flex; justify-content: space-between; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th, td { border: 1px solid #000; padding: 6px 8px; font-size: 11.5px; }
    th { background: #f2f4f7; font-weight: bold; text-align: left; }
    .right-label { text-align: right; font-weight: 500; }
    .right-val { text-align: right; }
    .grand-row td { font-weight: bold; background: #f2f4f7; font-size: 13px; }
    .words-box { border: 1px solid #000; padding: 8px; font-size: 11.5px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(biz.business_name)}</h1>
    <p>${escapeHtml(biz.tagline)}</p>
    <p>${escapeHtml(biz.address)}</p>
    <p>Ph: ${escapeHtml(biz.phone)}${biz.gstin ? ` | GSTIN: ${escapeHtml(biz.gstin)}` : ""}</p>
  </div>

  <div class="badge">TAX INVOICE</div>

  <div class="meta-box">
    <div class="meta-row">
      <div><strong>Invoice No.:</strong> ${escapeHtml(invoice.invoice_number)}</div>
      <div><strong>Date:</strong> ${formatDate(invoice.invoice_date)}</div>
    </div>
    <div><strong>Customer:</strong> ${escapeHtml(invoice.customer_name)}</div>
    ${invoice.customer_phone ? `<div><strong>Phone:</strong> ${escapeHtml(invoice.customer_phone)}</div>` : ""}
    ${invoice.customer_address ? `<div><strong>Address:</strong> ${escapeHtml(invoice.customer_address)}</div>` : ""}
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:8%; text-align:center;">Sl. No</th>
        <th style="width:48%;">Description of Goods</th>
        <th style="width:10%; text-align:right;">Qty</th>
        <th style="width:16%; text-align:right;">Rate</th>
        <th style="width:18%; text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      <tr>
        <td colspan="4" class="right-label">Sub Total</td>
        <td class="right-val">${formatINR(invoice.subtotal)}</td>
      </tr>
      ${taxRowsHtml}
      ${roundOffHtml}
      <tr class="grand-row">
        <td colspan="4" class="right-label">Grand Total</td>
        <td class="right-val">${formatINR(invoice.grand_total)}</td>
      </tr>
    </tbody>
  </table>

  <div class="words-box">
    <strong>Amount Chargeable (in words):</strong><br/>
    ${escapeHtml(invoice.amount_in_words)}
  </div>
</body>
</html>`;
}

export async function printInvoiceA4(invoice: Invoice, biz: BusinessSettings): Promise<void> {
  const html = buildInvoiceHtml(invoice, biz);
  await Print.printAsync({ html });
}

export async function generateAndShareInvoicePdf(invoice: Invoice, biz: BusinessSettings): Promise<string> {
  const html = buildInvoiceHtml(invoice, biz);
  if (Platform.OS === "web") {
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      win.print();
    } else {
      await Print.printAsync({ html });
    }
    return "";
  }
  const { uri } = await Print.printToFileAsync({ html });
  const targetUri = `${FileSystem.documentDirectory}${invoice.invoice_number}.pdf`;
  await FileSystem.copyAsync({ from: uri, to: targetUri });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(targetUri, {
      mimeType: "application/pdf",
      dialogTitle: `Invoice ${invoice.invoice_number}`,
      UTI: "com.adobe.pdf",
    });
  }
  return targetUri;
}
