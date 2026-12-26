import { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import Decimal from "decimal.js";
import { fetchCustomers, generateNextInvoiceNumber } from "@/src/db/sqlite";
import { useCartStore } from "@/src/store/cartStore";
import { calculateBillTotals, formatINR } from "@/src/utils/currency";

export default function CreateBillScreen() {
  const router = useRouter();
  const {
    items,
    customerName,
    customerPhone,
    customerAddress,
    gstRate,
    taxType,
    roundOffEnabled,
    setCustomer,
    updateItemQty,
    updateItemRate,
    removeItem,
    clearBill,
  } = useCartStore();

  const [invoiceNumber, setInvoiceNumber] = useState("AT-000001");
  const [customerModal, setCustomerModal] = useState(false);
  const [custSearch, setCustSearch] = useState("");
  const [newName, setNewName] = useState(customerName);
  const [newPhone, setNewPhone] = useState(customerPhone);
  const [newAddress, setNewAddress] = useState(customerAddress);

  useEffect(() => {
    generateNextInvoiceNumber().then(setInvoiceNumber);
  }, []);

  const { data: savedCustomers = [] } = useQuery({
    queryKey: ["customers", custSearch],
    queryFn: () => fetchCustomers(custSearch),
  });

  const totals = calculateBillTotals(items, gstRate, taxType, roundOffEnabled);
  const todayStr = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const handleProceed = () => {
    if (items.length === 0) {
      Alert.alert("Empty Bill", "Please add at least one product to the bill.");
      return;
    }
    const zeroPriceItem = items.find((i) => !i.rate || i.rate <= 0);
    if (zeroPriceItem) {
      Alert.alert(
        "Rate Missing",
        `Please enter a valid selling price for "${zeroPriceItem.product_name}".`
      );
      return;
    }
    router.push("/calculate-total");
  };

  const applyCustomer = () => {
    setCustomer({
      id: null,
      name: newName.trim() || "Walk-in Customer",
      phone: newPhone.trim(),
      address: newAddress.trim(),
    });
    setCustomerModal(false);
  };

  return (
    <View className="flex-1 bg-bgLight">
      <ScrollView className="flex-1 px-4 pt-4" contentContainerStyle={{ paddingBottom: 110 }}>
        {/* Invoice Meta Card */}
        <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
          <View className="flex-row justify-between mb-3">
            <View>
              <Text className="text-slate-400 text-xs">Invoice No.</Text>
              <Text className="text-slate-900 font-bold text-base">{invoiceNumber}</Text>
            </View>
            <View className="items-end">
              <Text className="text-slate-400 text-xs">Date</Text>
              <Text className="text-slate-900 font-semibold text-sm">{todayStr}</Text>
            </View>
          </View>

          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="text-slate-400 text-xs">Customer Details (Optional)</Text>
            <TouchableOpacity onPress={() => setCustomerModal(true)}>
              <Text className="text-royal text-xs font-semibold">Saved Customers</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            value={customerName}
            onChangeText={(t) =>
              setCustomer({ id: null, name: t, phone: customerPhone, address: customerAddress })
            }
            placeholder="Customer Name (leave blank for Walk-in)"
            placeholderTextColor="#94A3B8"
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-sm mb-2"
          />
          <View className="flex-row gap-2">
            <TextInput
              value={customerPhone}
              onChangeText={(t) =>
                setCustomer({ id: null, name: customerName, phone: t, address: customerAddress })
              }
              placeholder="Phone (optional)"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-xs"
            />
            <TextInput
              value={customerAddress}
              onChangeText={(t) =>
                setCustomer({ id: null, name: customerName, phone: customerPhone, address: t })
              }
              placeholder="Address (optional)"
              placeholderTextColor="#94A3B8"
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-xs"
            />
          </View>
        </View>

        {/* Product Table Card */}
        <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-4">
          <View className="flex-row bg-slate-100 px-3 py-2.5 border-b border-slate-200">
            <Text className="w-7 text-slate-600 font-bold text-xs">#</Text>
            <Text className="flex-1 text-slate-600 font-bold text-xs">Item(s)</Text>
            <Text className="w-16 text-center text-slate-600 font-bold text-xs">Qty</Text>
            <Text className="w-20 text-right text-slate-600 font-bold text-xs">Rate</Text>
            <Text className="w-20 text-right text-slate-600 font-bold text-xs">Amount</Text>
            <View className="w-7" />
          </View>

          {items.length === 0 ? (
            <View className="py-10 items-center px-4">
              <Ionicons name="cart-outline" size={36} color="#94A3B8" />
              <Text className="text-slate-500 text-sm mt-2 text-center">
                No items added yet. Tap "Add Item" below to select products.
              </Text>
            </View>
          ) : (
            items.map((item, idx) => {
              const lineAmount = new Decimal(item.rate || 0)
                .times(item.quantity || 0)
                .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
                .toNumber();
              return (
                <View
                  key={`${item.product_id}-${idx}`}
                  className="flex-row items-center px-3 py-2.5 border-b border-slate-100"
                >
                  <Text className="w-7 text-slate-500 text-xs">{idx + 1}</Text>
                  <Text className="flex-1 text-slate-900 font-medium text-xs pr-1" numberOfLines={2}>
                    {item.product_name}
                  </Text>
                  <TextInput
                    value={String(item.quantity)}
                    onChangeText={(t) => updateItemQty(idx, parseInt(t.replace(/[^0-9]/g, ""), 10) || 1)}
                    keyboardType="number-pad"
                    className="w-14 bg-slate-50 border border-slate-200 rounded-lg py-1 text-center text-xs font-bold text-slate-900 mx-1"
                  />
                  <TextInput
                    value={item.rate ? String(item.rate) : ""}
                    placeholder="0"
                    onChangeText={(t) => updateItemRate(idx, parseFloat(t.replace(/[^0-9.]/g, "")) || 0)}
                    keyboardType="decimal-pad"
                    className="w-18 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1 text-right text-xs font-semibold text-slate-900 mx-1"
                  />
                  <Text className="w-20 text-right text-slate-900 font-bold text-xs">
                    {formatINR(lineAmount)}
                  </Text>
                  <TouchableOpacity onPress={() => removeItem(idx)} className="w-7 items-end">
                    <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </View>

        {/* Action Row: + Add Item | Clear */}
        <View className="flex-row gap-3 mb-4">
          <TouchableOpacity
            onPress={() => router.push("/products")}
            className="flex-1 bg-white border border-royal rounded-xl py-3 flex-row items-center justify-center gap-1.5"
          >
            <Ionicons name="add" size={18} color="#2563EB" />
            <Text className="text-royal font-bold text-sm">Add Item</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (items.length > 0) {
                Alert.alert("Clear Bill", "Remove all items from this bill?", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Clear", style: "destructive", onPress: clearBill },
                ]);
              }
            }}
            className="flex-1 bg-white border border-red-300 rounded-xl py-3 flex-row items-center justify-center gap-1.5"
          >
            <Ionicons name="trash-outline" size={17} color="#DC2626" />
            <Text className="text-red-600 font-bold text-sm">Clear</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom Sticky Total + Next */}
      <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-4 py-3 flex-row items-center justify-between">
        <View>
          <Text className="text-slate-500 text-xs">
            Subtotal ({totals.totalQuantity} qty)
          </Text>
          <Text className="text-navy text-lg font-bold">{formatINR(totals.subtotal)}</Text>
        </View>
        <TouchableOpacity
          onPress={handleProceed}
          className="bg-navy px-5 py-3.5 rounded-xl flex-row items-center gap-1.5"
        >
          <Text className="text-white font-bold text-sm">Calculate & Total</Text>
          <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Customer Picker / Entry Modal */}
      <Modal visible={customerModal} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-3xl p-5 max-h-[85%]">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-slate-900 text-lg font-bold">Customer Details</Text>
              <TouchableOpacity onPress={() => setCustomerModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <TextInput
              value={newName}
              onChangeText={(t) => {
                setNewName(t);
                setCustSearch(t);
              }}
              placeholder="Customer Name (leave blank for Walk-in)"
              className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-2.5"
            />
            <TextInput
              value={newPhone}
              onChangeText={setNewPhone}
              placeholder="Phone Number (optional)"
              keyboardType="phone-pad"
              className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-2.5"
            />
            <TextInput
              value={newAddress}
              onChangeText={setNewAddress}
              placeholder="Address (optional)"
              className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
            />

            <TouchableOpacity
              onPress={applyCustomer}
              className="bg-navy rounded-xl py-3 items-center mb-3"
            >
              <Text className="text-white font-bold text-sm">Use Customer</Text>
            </TouchableOpacity>

            {savedCustomers.length > 0 && (
              <>
                <Text className="text-slate-500 text-xs font-semibold mb-2">Saved Customers</Text>
                <ScrollView className="max-h-44">
                  {savedCustomers.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => {
                        setCustomer({
                          id: c.id,
                          name: c.name,
                          phone: c.phone || "",
                          address: c.address || "",
                        });
                        setCustomerModal(false);
                      }}
                      className="py-2.5 border-b border-slate-100"
                    >
                      <Text className="text-slate-900 font-semibold text-sm">{c.name}</Text>
                      {c.phone ? <Text className="text-slate-500 text-xs">{c.phone}</Text> : null}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
