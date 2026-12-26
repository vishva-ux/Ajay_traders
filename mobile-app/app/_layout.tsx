import "../global.css";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import { getDb } from "@/src/db/sqlite";
import { syncAllPending } from "@/src/services/syncService";

const queryClient = new QueryClient();

export default function RootLayout() {
  useEffect(() => {
    getDb().then(() => {
      syncAllPending().then(() => {
        queryClient.invalidateQueries();
      });
    });

    const unsub = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        syncAllPending().then((res) => {
          if (res.syncedInvoices > 0) {
            queryClient.invalidateQueries();
          }
        });
      }
    });

    return () => unsub();
  }, []);

  const stackContent = (
    <>
      <StatusBar style="light" backgroundColor="#142B55" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#142B55" },
          headerTintColor: "#FFFFFF",
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: "#F5F7FB" },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="dashboard" options={{ headerShown: false }} />
        <Stack.Screen name="products" options={{ title: "Products" }} />
        <Stack.Screen name="create-bill" options={{ title: "Create Invoice" }} />
        <Stack.Screen name="calculate-total" options={{ title: "Calculate & Total" }} />
        <Stack.Screen name="invoice-preview/[id]" options={{ title: "Invoice Preview" }} />
        <Stack.Screen name="history" options={{ title: "Invoice History" }} />
        <Stack.Screen name="reports" options={{ title: "Sales Reports" }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
      </Stack>
    </>
  );

  return (
    <QueryClientProvider client={queryClient}>
      {Platform.OS === "web" ? (
        <View className="flex-1 bg-slate-200 items-center justify-center">
          <View className="w-full max-w-[430px] flex-1 bg-bgLight shadow-2xl overflow-hidden">
            {stackContent}
          </View>
        </View>
      ) : (
        stackContent
      )}
    </QueryClientProvider>
  );
}
