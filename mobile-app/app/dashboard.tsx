import { useCallback, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchDashboardStats, fetchInvoices } from "@/src/db/sqlite";
import { formatINR } from "@/src/utils/currency";
import { syncAllPending } from "@/src/services/syncService";

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning!";
  if (h < 17) return "Good Afternoon!";
  return "Good Evening!";
}

export default function DashboardScreen() {
  const router = useRouter();
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: fetchDashboardStats,
  });

  const { data: recentInvoices = [], refetch: refetchInvoices } = useQuery({
    queryKey: ["recent-invoices"],
    queryFn: async () => (await fetchInvoices("", "all")).slice(0, 5),
  });

  useFocusEffect(
    useCallback(() => {
      refetchStats();
      refetchInvoices();
    }, [refetchStats, refetchInvoices])
  );

  const handleManualSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncMsg("Syncing with cloud server...");
    try {
      const res = await syncAllPending();
      await refetchStats();
      await refetchInvoices();
      if (res.error) {
        setSyncMsg(`Sync failed: ${res.error}`);
      } else if (res.syncedInvoices > 0) {
        setSyncMsg(`Synced ${res.syncedInvoices} invoice(s) successfully!`);
      } else if (res.failedInvoices > 0) {
        setSyncMsg(`${res.failedInvoices} invoice(s) failed to sync.`);
      } else {
        setSyncMsg("All invoices are up to date.");
      }
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMsg(null), 5000);
    }
  };

  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <SafeAreaView className="flex-1 bg-navy" edges={["top"]}>
      {/* Top Navy Header */}
      <View className="bg-navy px-5 pt-2 pb-4 flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <View className="w-10 h-10 rounded-xl bg-white/15 items-center justify-center">
            <MaterialCommunityIcons name="storefront-outline" size={22} color="#FFFFFF" />
          </View>
          <View>
            <Text className="text-white text-lg font-bold">Ajay Traders</Text>
            <Text className="text-blue-200 text-xs">Billing & Invoicing</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleManualSync}
          disabled={syncing}
          className="flex-row items-center gap-1.5 bg-white/15 px-3 py-1.5 rounded-full"
        >
          <Ionicons
            name={syncing ? "sync-outline" : stats?.pendingSyncCount ? "cloud-upload-outline" : "cloud-done-outline"}
            size={16}
            color="#FFFFFF"
          />
          <Text className="text-white text-xs font-semibold">
            {syncing ? "Syncing..." : stats?.pendingSyncCount ? `${stats.pendingSyncCount} Pending` : "Synced"}
          </Text>
        </TouchableOpacity>
      </View>

      {syncMsg ? (
        <View className="bg-blue-600 px-4 py-2">
          <Text className="text-white text-xs font-semibold text-center">{syncMsg}</Text>
        </View>
      ) : null}

      {/* Main Content */}
      <ScrollView className="flex-1 bg-bgLight rounded-t-3xl px-4 pt-5" contentContainerStyle={{ paddingBottom: 32 }}>
        <Text className="text-slate-900 text-xl font-bold">{getGreeting()}</Text>
        <Text className="text-slate-500 text-xs mb-4">{todayFormatted}</Text>

        {/* 2x2 KPI Cards */}
        <View className="flex-row gap-3 mb-3">
          <View className="flex-1 bg-white rounded-2xl p-4 border border-slate-200">
            <View className="flex-row items-center gap-2 mb-1">
              <View className="w-8 h-8 rounded-lg bg-emerald-50 items-center justify-center">
                <Ionicons name="cash-outline" size={18} color="#059669" />
              </View>
              <Text className="text-slate-900 text-lg font-bold" numberOfLines={1}>
                {formatINR(stats?.todaySales ?? 0)}
              </Text>
            </View>
            <Text className="text-slate-500 text-xs font-medium">Today's Sales</Text>
          </View>

          <View className="flex-1 bg-white rounded-2xl p-4 border border-slate-200">
            <View className="flex-row items-center gap-2 mb-1">
              <View className="w-8 h-8 rounded-lg bg-blue-50 items-center justify-center">
                <Ionicons name="receipt-outline" size={18} color="#2563EB" />
              </View>
              <Text className="text-slate-900 text-lg font-bold">{stats?.totalInvoices ?? 0}</Text>
            </View>
            <Text className="text-slate-500 text-xs font-medium">Total Invoices</Text>
          </View>
        </View>

        <View className="flex-row gap-3 mb-4">
          <View className="flex-1 bg-white rounded-2xl p-4 border border-slate-200">
            <View className="flex-row items-center gap-2 mb-1">
              <View className="w-8 h-8 rounded-lg bg-indigo-50 items-center justify-center">
                <Ionicons name="cube-outline" size={18} color="#4F46E5" />
              </View>
              <Text className="text-slate-900 text-lg font-bold">{stats?.totalProducts ?? 0}</Text>
            </View>
            <Text className="text-slate-500 text-xs font-medium">Products</Text>
          </View>

          <View className="flex-1 bg-white rounded-2xl p-4 border border-slate-200">
            <View className="flex-row items-center gap-2 mb-1">
              <View className="w-8 h-8 rounded-lg bg-amber-50 items-center justify-center">
                <Ionicons name="people-outline" size={18} color="#D97706" />
              </View>
              <Text className="text-slate-900 text-lg font-bold">{stats?.totalCustomers ?? 0}</Text>
            </View>
            <Text className="text-slate-500 text-xs font-medium">Customers</Text>
          </View>
        </View>

        {/* Create New Bill CTA */}
        <TouchableOpacity
          onPress={() => router.push("/create-bill")}
          activeOpacity={0.85}
          className="bg-navy rounded-2xl py-4 px-5 flex-row items-center justify-between mb-4"
        >
          <View className="flex-row items-center gap-3">
            <Ionicons name="add-circle-outline" size={24} color="#FFFFFF" />
            <Text className="text-white text-base font-bold">Create New Bill</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Quick Navigation Grid */}
        <View className="flex-row gap-3 mb-3">
          <TouchableOpacity
            onPress={() => router.push("/products")}
            className="flex-1 bg-white rounded-2xl p-4 border border-slate-200 flex-row items-center gap-3"
          >
            <Ionicons name="pricetags-outline" size={22} color="#142B55" />
            <Text className="text-slate-800 font-semibold text-sm">Products</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/history")}
            className="flex-1 bg-white rounded-2xl p-4 border border-slate-200 flex-row items-center gap-3"
          >
            <Ionicons name="document-text-outline" size={22} color="#142B55" />
            <Text className="text-slate-800 font-semibold text-sm">Previous Bills</Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row gap-3 mb-5">
          <TouchableOpacity
            onPress={() => router.push("/reports")}
            className="flex-1 bg-white rounded-2xl p-4 border border-slate-200 flex-row items-center gap-3"
          >
            <Ionicons name="bar-chart-outline" size={22} color="#142B55" />
            <Text className="text-slate-800 font-semibold text-sm">Reports</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/settings")}
            className="flex-1 bg-white rounded-2xl p-4 border border-slate-200 flex-row items-center gap-3"
          >
            <Ionicons name="settings-outline" size={22} color="#142B55" />
            <Text className="text-slate-800 font-semibold text-sm">Settings</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Invoices */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-slate-900 text-base font-bold">Recent Invoices</Text>
          <TouchableOpacity onPress={() => router.push("/history")}>
            <Text className="text-royal text-sm font-semibold">View All</Text>
          </TouchableOpacity>
        </View>

        {recentInvoices.length === 0 ? (
          <View className="bg-white rounded-2xl p-6 border border-slate-200 items-center">
            <Ionicons name="receipt-outline" size={32} color="#94A3B8" />
            <Text className="text-slate-500 text-sm mt-2">No invoices generated yet.</Text>
          </View>
        ) : (
          recentInvoices.map((inv) => (
            <TouchableOpacity
              key={inv.id}
              onPress={() => router.push(`/invoice-preview/${inv.id}`)}
              className="bg-white rounded-2xl p-4 border border-slate-200 mb-2.5 flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-3 flex-1">
                <View className="w-10 h-10 rounded-xl bg-slate-100 items-center justify-center">
                  <Ionicons name="document-text-outline" size={20} color="#142B55" />
                </View>
                <View className="flex-1">
                  <Text className="text-slate-900 font-bold text-sm">{inv.invoice_number}</Text>
                  <Text className="text-slate-600 text-xs" numberOfLines={1}>
                    {inv.customer_name}
                  </Text>
                  <Text className="text-slate-400 text-[11px]">
                    {new Date(inv.invoice_date).toLocaleString("en-IN", {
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
                <Text className="text-slate-900 font-bold text-sm">{formatINR(inv.grand_total)}</Text>
                <Text
                  className={`text-[11px] font-semibold mt-0.5 ${
                    inv.sync_status === "synced"
                      ? "text-emerald-600"
                      : inv.sync_status === "failed"
                      ? "text-red-600"
                      : "text-amber-600"
                  }`}
                >
                  {inv.sync_status.toUpperCase()}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
