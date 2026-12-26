import { useState } from "react";
import { FlatList, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { fetchInvoices } from "@/src/db/sqlite";
import { formatINR } from "@/src/utils/currency";

const DATE_FILTERS: { key: "all" | "today" | "week" | "month"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
];

export default function HistoryScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "week" | "month">("all");

  const { data: invoices = [] } = useQuery({
    queryKey: ["invoices", search, dateFilter],
    queryFn: () => fetchInvoices(search, dateFilter),
  });

  return (
    <View className="flex-1 bg-bgLight">
      <View className="bg-white px-4 pt-3 pb-2 border-b border-slate-200">
        <View className="flex-row items-center bg-slate-100 rounded-xl px-3 py-2 mb-3">
          <Ionicons name="search-outline" size={18} color="#64748B" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by invoice no. or customer..."
            placeholderTextColor="#94A3B8"
            className="flex-1 ml-2 text-slate-900 text-sm"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View className="flex-row gap-2 pb-1">
          {DATE_FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setDateFilter(f.key)}
              className={`px-3.5 py-1.5 rounded-full ${
                dateFilter === f.key ? "bg-navy" : "bg-slate-100"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  dateFilter === f.key ? "text-white" : "text-slate-700"
                }`}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={invoices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 14, paddingBottom: 30 }}
        ListEmptyComponent={
          <View className="bg-white rounded-2xl p-8 border border-slate-200 items-center mt-4">
            <Ionicons name="document-text-outline" size={36} color="#94A3B8" />
            <Text className="text-slate-500 text-sm mt-2">No invoices found.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => router.push(`/invoice-preview/${item.id}`)}
            className="bg-white rounded-2xl p-4 border border-slate-200 mb-2.5 flex-row items-center justify-between"
          >
            <View className="flex-row items-center gap-3 flex-1">
              <View className="w-10 h-10 rounded-xl bg-slate-100 items-center justify-center">
                <Ionicons name="receipt-outline" size={20} color="#142B55" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-900 font-bold text-sm">{item.invoice_number}</Text>
                <Text className="text-slate-600 text-xs" numberOfLines={1}>
                  {item.customer_name}
                </Text>
                <Text className="text-slate-400 text-[11px]">
                  {new Date(item.invoice_date).toLocaleString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
            </View>
            <View className="items-end">
              <Text className="text-slate-900 font-bold text-sm">{formatINR(item.grand_total)}</Text>
              <Text
                className={`text-[11px] font-semibold mt-0.5 ${
                  item.sync_status === "synced"
                    ? "text-emerald-600"
                    : item.sync_status === "failed"
                    ? "text-red-600"
                    : "text-amber-600"
                }`}
              >
                {item.sync_status.toUpperCase()}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
