import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { fetchInvoiceById, fetchSettings } from "@/src/db/sqlite";
import { generateAndShareInvoicePdf, printInvoiceA4 } from "@/src/services/pdfGenerator";
import { formatINR } from "@/src/utils/currency";

export default function InvoicePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [busy, setBusy] = useState(false);

  const { data: invoice, isLoading } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => fetchInvoiceById(id),
    enabled: Boolean(id),
  });

  const { data: biz } = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
  });

  const handlePrint = async () => {
    if (!invoice || !biz) return;
    setBusy(true);
    try {
      await printInvoiceA4(invoice, biz);
    } catch (err) {
      Alert.alert("Print Error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSharePdf = async () => {
    if (!invoice || !biz) return;
    setBusy(true);
    try {
      await generateAndShareInvoicePdf(invoice, biz);
    } catch (err) {
      Alert.alert("PDF Error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading || !invoice || !biz) {
    return (
      <View className="flex-1 items-center justify-center bg-bgLight">
        <ActivityIndicator size="large" color="#142B55" />
      </View>
    );
  }

  const halfRate = (invoice.gst_rate / 2).toFixed(2).replace(/\.00$/, "");
  const fullRate = invoice.gst_rate.toFixed(2).replace(/\.00$/, "");
  const formattedDate = new Date(invoice.invoice_date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <View className="flex-1 bg-bgLight">
      <Stack.Screen
        options={{
          title: "Invoice Preview",
          headerRight: () => (
            <TouchableOpacity onPress={handleSaveSharePdf} className="p-1">
              <Ionicons name="share-social-outline" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView className="flex-1 p-3" contentContainerStyle={{ paddingBottom: 100 }}>
        {/* White A4 Invoice Sheet */}
        <View className="bg-white border border-slate-300 rounded-xl p-4">
          <View className="items-center mb-3">
            <Text className="text-black text-xl font-bold uppercase">{biz.business_name}</Text>
            <Text className="text-slate-700 text-xs">{biz.tagline}</Text>
            <Text className="text-slate-700 text-xs text-center">{biz.address}</Text>
            <Text className="text-slate-700 text-xs">
              Ph: {biz.phone}
              {biz.gstin ? ` | GSTIN: ${biz.gstin}` : ""}
            </Text>
          </View>

          <View className="bg-slate-100 border border-black py-1.5 items-center mb-2.5">
            <Text className="text-black font-bold text-xs tracking-wider">TAX INVOICE</Text>
          </View>

          <View className="border border-black p-2.5 mb-2.5">
            <View className="flex-row justify-between mb-1">
              <Text className="text-black text-xs">
                <Text className="font-bold">Invoice No.: </Text>
                {invoice.invoice_number}
              </Text>
              <Text className="text-black text-xs">
                <Text className="font-bold">Date: </Text>
                {formattedDate}
              </Text>
            </View>
            <Text className="text-black text-xs">
              <Text className="font-bold">Customer: </Text>
              {invoice.customer_name}
            </Text>
            {invoice.customer_phone ? (
              <Text className="text-black text-xs">
                <Text className="font-bold">Phone: </Text>
                {invoice.customer_phone}
              </Text>
            ) : null}
            {invoice.customer_address ? (
              <Text className="text-black text-xs">
                <Text className="font-bold">Address: </Text>
                {invoice.customer_address}
              </Text>
            ) : null}
          </View>

          {/* Table */}
          <View className="border border-black mb-2.5">
            <View className="flex-row bg-slate-100 border-b border-black py-1.5 px-2">
              <Text className="w-8 text-black font-bold text-[11px] text-center">Sl.No</Text>
              <Text className="flex-1 text-black font-bold text-[11px]">Description of Goods</Text>
              <Text className="w-10 text-black font-bold text-[11px] text-right">Qty</Text>
              <Text className="w-16 text-black font-bold text-[11px] text-right">Rate</Text>
              <Text className="w-20 text-black font-bold text-[11px] text-right">Amount</Text>
            </View>

            {invoice.items.map((item) => (
              <View key={item.id} className="flex-row border-b border-slate-300 py-1.5 px-2">
                <Text className="w-8 text-black text-[11px] text-center">{item.sl_no}</Text>
                <Text className="flex-1 text-black text-[11px] pr-1">{item.product_name}</Text>
                <Text className="w-10 text-black text-[11px] text-right">{item.quantity}</Text>
                <Text className="w-16 text-black text-[11px] text-right">
                  {formatINR(item.rate)}
                </Text>
                <Text className="w-20 text-black text-[11px] text-right font-medium">
                  {formatINR(item.amount)}
                </Text>
              </View>
            ))}

            {/* Totals Rows */}
            <View className="flex-row justify-between px-2 py-1 border-b border-slate-300">
              <Text className="text-black text-[11px] font-semibold">Sub Total</Text>
              <Text className="text-black text-[11px] font-semibold">
                {formatINR(invoice.subtotal)}
              </Text>
            </View>

            {invoice.tax_type === "IGST" ? (
              <View className="flex-row justify-between px-2 py-1 border-b border-slate-300">
                <Text className="text-black text-[11px]">IGST ({fullRate}%)</Text>
                <Text className="text-black text-[11px]">{formatINR(invoice.igst_amount)}</Text>
              </View>
            ) : (
              <>
                <View className="flex-row justify-between px-2 py-1 border-b border-slate-300">
                  <Text className="text-black text-[11px]">CGST ({halfRate}%)</Text>
                  <Text className="text-black text-[11px]">{formatINR(invoice.cgst_amount)}</Text>
                </View>
                <View className="flex-row justify-between px-2 py-1 border-b border-slate-300">
                  <Text className="text-black text-[11px]">SGST ({halfRate}%)</Text>
                  <Text className="text-black text-[11px]">{formatINR(invoice.sgst_amount)}</Text>
                </View>
              </>
            )}

            {invoice.round_off_enabled && (
              <View className="flex-row justify-between px-2 py-1 border-b border-slate-300">
                <Text className="text-black text-[11px]">Round Off</Text>
                <Text className="text-black text-[11px]">
                  {formatINR(invoice.round_off_amount)}
                </Text>
              </View>
            )}

            <View className="flex-row justify-between px-2 py-2 bg-slate-100">
              <Text className="text-black text-xs font-bold">Grand Total</Text>
              <Text className="text-black text-xs font-bold">{formatINR(invoice.grand_total)}</Text>
            </View>
          </View>

          <View className="border border-black p-2">
            <Text className="text-black text-[11px] font-bold">Amount Chargeable (in words):</Text>
            <Text className="text-black text-[11px] mt-0.5">{invoice.amount_in_words}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Print & Save PDF Actions */}
      <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-4 py-3 flex-row gap-3">
        <TouchableOpacity
          disabled={busy}
          onPress={handlePrint}
          className="flex-1 bg-white border border-navy rounded-xl py-3.5 flex-row items-center justify-center gap-2"
        >
          <Ionicons name="print-outline" size={18} color="#142B55" />
          <Text className="text-navy font-bold text-sm">Print</Text>
        </TouchableOpacity>

        <TouchableOpacity
          disabled={busy}
          onPress={handleSaveSharePdf}
          className="flex-1 bg-navy rounded-xl py-3.5 flex-row items-center justify-center gap-2"
        >
          <Ionicons name="download-outline" size={18} color="#FFFFFF" />
          <Text className="text-white font-bold text-sm">Save / Share PDF</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
