import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import Decimal from "decimal.js";
import { createInvoiceLocal, generateNextInvoiceNumber } from "@/src/db/sqlite";
import { syncAllPending } from "@/src/services/syncService";
import { useCartStore } from "@/src/store/cartStore";
import { calculateBillTotals, formatINR } from "@/src/utils/currency";

const GST_PRESETS = [0, 5, 12, 18, 28];

export default function CalculateTotalScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);

  const {
    items,
    customerId,
    customerName,
    customerPhone,
    customerAddress,
    taxType,
    gstRate,
    roundOffEnabled,
    setTaxType,
    setGstRate,
    setRoundOffEnabled,
    clearBill,
  } = useCartStore();

  const totals = calculateBillTotals(items, gstRate, taxType, roundOffEnabled);
  const halfRateStr = (gstRate / 2).toFixed(2).replace(/\.00$/, "");

  const handleGenerateInvoice = async () => {
    if (items.length === 0) {
      Alert.alert("Empty Bill", "Please add items first.");
      return;
    }
    setSaving(true);
    try {
      const invoiceNumber = await generateNextInvoiceNumber();
      const invoice = await createInvoiceLocal({
        invoice_number: invoiceNumber,
        invoice_date: new Date().toISOString(),
        customer_id: customerId,
        customer_name: customerName || "Walk-in Customer",
        customer_phone: customerPhone || null,
        customer_address: customerAddress || null,
        subtotal: totals.subtotal,
        total_quantity: totals.totalQuantity,
        tax_type: taxType,
        gst_rate: gstRate,
        cgst_amount: totals.cgstAmount,
        sgst_amount: totals.sgstAmount,
        igst_amount: totals.igstAmount,
        round_off_enabled: roundOffEnabled,
        round_off_amount: totals.roundOffAmount,
        grand_total: totals.grandTotal,
        amount_in_words: totals.amountInWords,
        items: items.map((it, idx) => ({
          product_id: it.product_id,
          sl_no: idx + 1,
          product_name: it.product_name,
          unit: it.unit,
          quantity: it.quantity,
          rate: it.rate,
          amount: new Decimal(it.rate)
            .times(it.quantity)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
            .toNumber(),
        })),
      });

      clearBill();
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      queryClient.invalidateQueries({ queryKey: ["recent-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });

      // Trigger background sync without blocking offline user flow
      syncAllPending().then(() => {
        queryClient.invalidateQueries({ queryKey: ["invoices"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      });

      router.replace(`/invoice-preview/${invoice.id}`);
    } catch (err) {
      Alert.alert("Error", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-bgLight px-4 pt-4" contentContainerStyle={{ paddingBottom: 36 }}>
      {/* Tax Type Card */}
      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
        <Text className="text-slate-900 font-bold text-sm mb-3">Tax Type</Text>
        <View className="flex-row gap-3">
          <TouchableOpacity
            onPress={() => setTaxType("CGST_SGST")}
            className={`flex-1 rounded-xl p-3 border ${
              taxType === "CGST_SGST"
                ? "bg-blue-50 border-royal"
                : "bg-slate-50 border-slate-200"
            }`}
          >
            <Text className={`font-bold text-sm ${taxType === "CGST_SGST" ? "text-navy" : "text-slate-700"}`}>
              CGST + SGST
            </Text>
            <Text className="text-slate-500 text-xs">(Intra-State)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setTaxType("IGST")}
            className={`flex-1 rounded-xl p-3 border ${
              taxType === "IGST"
                ? "bg-blue-50 border-royal"
                : "bg-slate-50 border-slate-200"
            }`}
          >
            <Text className={`font-bold text-sm ${taxType === "IGST" ? "text-navy" : "text-slate-700"}`}>
              IGST
            </Text>
            <Text className="text-slate-500 text-xs">(Inter-State)</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* GST Percentage Card */}
      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-slate-900 font-bold text-sm">GST Percentage</Text>
          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={() => setGstRate(Math.max(0, gstRate - 1))}
              className="w-8 h-8 rounded-lg bg-slate-100 items-center justify-center"
            >
              <Ionicons name="remove" size={16} color="#142B55" />
            </TouchableOpacity>
            <TextInput
              value={String(gstRate)}
              onChangeText={(t) => setGstRate(parseFloat(t.replace(/[^0-9.]/g, "")) || 0)}
              keyboardType="decimal-pad"
              className="w-16 bg-slate-50 border border-slate-200 rounded-lg py-1 text-center font-bold text-slate-900"
            />
            <Text className="text-slate-700 font-bold">%</Text>
            <TouchableOpacity
              onPress={() => setGstRate(Math.min(100, gstRate + 1))}
              className="w-8 h-8 rounded-lg bg-slate-100 items-center justify-center"
            >
              <Ionicons name="add" size={16} color="#142B55" />
            </TouchableOpacity>
          </View>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {GST_PRESETS.map((rate) => (
            <TouchableOpacity
              key={rate}
              onPress={() => setGstRate(rate)}
              className={`px-3.5 py-1.5 rounded-full border ${
                gstRate === rate ? "bg-navy border-navy" : "bg-slate-50 border-slate-200"
              }`}
            >
              <Text className={`text-xs font-bold ${gstRate === rate ? "text-white" : "text-slate-700"}`}>
                {rate}%
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Breakdown Card */}
      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
        <View className="flex-row justify-between py-2">
          <Text className="text-slate-600 text-sm">Sub Total</Text>
          <Text className="text-slate-900 font-semibold text-sm">{formatINR(totals.subtotal)}</Text>
        </View>

        {taxType === "IGST" ? (
          <View className="flex-row justify-between py-2">
            <Text className="text-slate-600 text-sm">IGST ({gstRate}%)</Text>
            <Text className="text-slate-900 font-semibold text-sm">{formatINR(totals.igstAmount)}</Text>
          </View>
        ) : (
          <>
            <View className="flex-row justify-between py-2">
              <Text className="text-slate-600 text-sm">CGST ({halfRateStr}%)</Text>
              <Text className="text-slate-900 font-semibold text-sm">{formatINR(totals.cgstAmount)}</Text>
            </View>
            <View className="flex-row justify-between py-2">
              <Text className="text-slate-600 text-sm">SGST ({halfRateStr}%)</Text>
              <Text className="text-slate-900 font-semibold text-sm">{formatINR(totals.sgstAmount)}</Text>
            </View>
          </>
        )}

        <View className="flex-row items-center justify-between py-2 border-t border-slate-100 mt-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-slate-700 text-sm font-medium">Round Off</Text>
            <Switch value={roundOffEnabled} onValueChange={setRoundOffEnabled} trackColor={{ true: "#2563EB" }} />
          </View>
          <Text className="text-slate-900 font-semibold text-sm">{formatINR(totals.roundOffAmount)}</Text>
        </View>

        <View className="bg-blue-50 rounded-xl p-3.5 mt-2 flex-row items-center justify-between">
          <Text className="text-navy font-bold text-base">Grand Total</Text>
          <Text className="text-navy font-bold text-xl">{formatINR(totals.grandTotal)}</Text>
        </View>
      </View>

      {/* Amount in Words */}
      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-5">
        <Text className="text-slate-500 text-xs font-semibold mb-1">Amount in Words</Text>
        <Text className="text-slate-900 font-semibold text-sm">{totals.amountInWords}</Text>
      </View>

      <TouchableOpacity
        disabled={saving}
        onPress={handleGenerateInvoice}
        className="bg-navy rounded-2xl py-4 flex-row items-center justify-center gap-2"
      >
        {saving ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="document-text-outline" size={20} color="#FFFFFF" />
            <Text className="text-white font-bold text-base">Preview & Generate Invoice</Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}
