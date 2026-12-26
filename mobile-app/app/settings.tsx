import { useEffect, useState } from "react";
import { Alert, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { fetchSettings, updateSettings } from "@/src/db/sqlite";
import { syncAllPending } from "@/src/services/syncService";
import { useCartStore } from "@/src/store/cartStore";

export default function SettingsScreen() {
  const queryClient = useQueryClient();
  const { setGstRate, setTaxType } = useCartStore();
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: fetchSettings });

  const [businessName, setBusinessName] = useState("Ajay Traders");
  const [tagline, setTagline] = useState("Wholesale & Distribution");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [defaultGst, setDefaultGst] = useState("18");
  const [prefix, setPrefix] = useState("AT-");
  const [apiUrl, setApiUrl] = useState("http://10.0.2.2:8000");

  useEffect(() => {
    if (settings) {
      setBusinessName(settings.business_name);
      setTagline(settings.tagline);
      setAddress(settings.address);
      setPhone(settings.phone);
      setGstin(settings.gstin);
      setDefaultGst(String(settings.default_gst_rate));
      setPrefix(settings.invoice_prefix);
      setApiUrl(settings.api_base_url);
    }
  }, [settings]);

  const notify = (title: string, msg: string) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n\n${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  };

  const handleSave = async () => {
    const gstNum = parseFloat(defaultGst) || 18;
    const saved = await updateSettings({
      business_name: businessName.trim() || "Ajay Traders",
      tagline: tagline.trim() || "Wholesale & Distribution",
      address: address.trim(),
      phone: phone.trim(),
      gstin: gstin.trim(),
      default_gst_rate: gstNum,
      invoice_prefix: prefix.trim() || "AT-",
      api_base_url: apiUrl.trim() || "https://ajay-traders.onrender.com",
    });
    setGstRate(saved.default_gst_rate);
    setTaxType(saved.default_tax_type);
    queryClient.invalidateQueries({ queryKey: ["settings"] });
    notify("Saved", "Business and sync settings updated.");
  };

  const handleSyncNow = async () => {
    const res = await syncAllPending();
    queryClient.invalidateQueries();
    notify(
      res.error ? "Sync Error" : "Sync Complete",
      res.error
        ? res.error
        : `Synced invoices: ${res.syncedInvoices}\nFailed: ${res.failedInvoices}`
    );
  };

  return (
    <ScrollView className="flex-1 bg-bgLight px-4 pt-4" contentContainerStyle={{ paddingBottom: 40 }}>
      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-4">
        <Text className="text-navy font-bold text-base mb-3">Business Details</Text>

        <Text className="text-slate-600 text-xs font-semibold mb-1">Business Name</Text>
        <TextInput
          value={businessName}
          onChangeText={setBusinessName}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
        />

        <Text className="text-slate-600 text-xs font-semibold mb-1">Tagline</Text>
        <TextInput
          value={tagline}
          onChangeText={setTagline}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
        />

        <Text className="text-slate-600 text-xs font-semibold mb-1">Address</Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          multiline
          className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
        />

        <Text className="text-slate-600 text-xs font-semibold mb-1">Phone</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
        />

        <Text className="text-slate-600 text-xs font-semibold mb-1">GSTIN (Optional)</Text>
        <TextInput
          value={gstin}
          onChangeText={setGstin}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
        />

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Text className="text-slate-600 text-xs font-semibold mb-1">Default GST %</Text>
            <TextInput
              value={defaultGst}
              onChangeText={setDefaultGst}
              keyboardType="decimal-pad"
              className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
            />
          </View>
          <View className="flex-1">
            <Text className="text-slate-600 text-xs font-semibold mb-1">Invoice Prefix</Text>
            <TextInput
              value={prefix}
              onChangeText={setPrefix}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
            />
          </View>
        </View>
      </View>

      <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-4">
        <Text className="text-navy font-bold text-base mb-2">Cloud Sync</Text>
        <Text className="text-slate-600 text-xs font-semibold mb-1">Backend API Base URL</Text>
        <TextInput
          value={apiUrl}
          onChangeText={setApiUrl}
          autoCapitalize="none"
          className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
        />

        <TouchableOpacity
          onPress={handleSyncNow}
          className="bg-blue-50 border border-royal rounded-xl py-3 flex-row items-center justify-center gap-2"
        >
          <Ionicons name="sync-outline" size={18} color="#2563EB" />
          <Text className="text-royal font-bold text-sm">Sync Pending Data Now</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={handleSave} className="bg-navy rounded-2xl py-4 items-center">
        <Text className="text-white font-bold text-base">Save Settings</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
