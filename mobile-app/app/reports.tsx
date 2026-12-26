import { ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { fetchInvoices } from "@/src/db/sqlite";
import { formatINR } from "@/src/utils/currency";

export default function ReportsScreen() {
  const { data: allInvoices = [] } = useQuery({
    queryKey: ["report-all-invoices"],
    queryFn: () => fetchInvoices("", "all"),
  });

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startWeek = now.getTime() - 7 * 86400000;
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let todayTotal = 0;
  let weekTotal = 0;
  let monthTotal = 0;
  let allTotal = 0;

  for (const inv of allInvoices) {
    const t = new Date(inv.invoice_date).getTime();
    allTotal += inv.grand_total;
    if (t >= startToday) todayTotal += inv.grand_total;
    if (t >= startWeek) weekTotal += inv.grand_total;
    if (t >= startMonth) monthTotal += inv.grand_total;
  }

  return (
    <ScrollView className="flex-1 bg-bgLight px-4 pt-4">
      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
        <Text className="text-slate-500 text-xs font-semibold">Today's Sales</Text>
        <Text className="text-navy text-2xl font-bold mt-1">{formatINR(todayTotal)}</Text>
      </View>

      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
        <Text className="text-slate-500 text-xs font-semibold">Last 7 Days Sales</Text>
        <Text className="text-navy text-2xl font-bold mt-1">{formatINR(weekTotal)}</Text>
      </View>

      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
        <Text className="text-slate-500 text-xs font-semibold">This Month Sales</Text>
        <Text className="text-navy text-2xl font-bold mt-1">{formatINR(monthTotal)}</Text>
      </View>

      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-3">
        <Text className="text-slate-500 text-xs font-semibold">All-Time Local Sales</Text>
        <Text className="text-navy text-2xl font-bold mt-1">{formatINR(allTotal)}</Text>
        <Text className="text-slate-500 text-xs mt-1">
          Across {allInvoices.length} generated invoices
        </Text>
      </View>
    </ScrollView>
  );
}
