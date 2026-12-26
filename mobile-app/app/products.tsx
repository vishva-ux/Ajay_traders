import { useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  fetchCategories,
  fetchProducts,
  makeId,
  softDeleteProduct,
  upsertProduct,
} from "@/src/db/sqlite";
import {
  captureProductPhotoFromCamera,
  pickProductPhotoFromGallery,
  removeLocalPhoto,
} from "@/src/services/imageStorage";
import { syncAllPending } from "@/src/services/syncService";
import { useCartStore } from "@/src/store/cartStore";
import type { Product } from "@/src/types";
import { calculateBillTotals, formatINR } from "@/src/utils/currency";

export default function ProductsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formCategoryId, setFormCategoryId] = useState<number>(1);
  const [formPrice, setFormPrice] = useState("");
  const [formUnit, setFormUnit] = useState("Pcs");
  const [formImageUri, setFormImageUri] = useState<string | null>(null);

  const { items, setProductQty, gstRate, taxType, roundOffEnabled } = useCartStore();

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: products = [] } = useQuery({
    queryKey: ["products", search, selectedCategory],
    queryFn: () => fetchProducts(search, selectedCategory),
  });

  const getCartQty = (productId: string) =>
    items.find((i) => i.product_id === productId)?.quantity ?? 0;

  const billSummary = calculateBillTotals(items, gstRate, taxType, roundOffEnabled);

  const openAddModal = () => {
    setEditingId(null);
    setFormName("");
    setFormCategoryId(selectedCategory ?? 1);
    setFormPrice("");
    setFormUnit("Pcs");
    setFormImageUri(null);
    setModalVisible(true);
  };

  const openEditModal = (product: Product) => {
    setEditingId(product.id);
    setFormName(product.name);
    setFormCategoryId(product.category_id);
    setFormPrice(product.selling_price !== null ? String(product.selling_price) : "");
    setFormUnit(product.unit || "Pcs");
    setFormImageUri(product.local_image_uri);
    setModalVisible(true);
  };

  const handlePickGallery = async () => {
    try {
      const uri = await pickProductPhotoFromGallery(editingId || makeId("tmp"));
      if (uri) setFormImageUri(uri);
    } catch (err) {
      Alert.alert("Permission Required", (err as Error).message);
    }
  };

  const handleCaptureCamera = async () => {
    try {
      const uri = await captureProductPhotoFromCamera(editingId || makeId("tmp"));
      if (uri) setFormImageUri(uri);
    } catch (err) {
      Alert.alert("Permission Required", (err as Error).message);
    }
  };

  const handleRemovePhoto = async () => {
    await removeLocalPhoto(formImageUri);
    setFormImageUri(null);
  };

  const handleSaveProduct = async () => {
    if (!formName.trim()) {
      Alert.alert("Validation", "Please enter a product name.");
      return;
    }
    const parsedPrice = formPrice.trim() === "" ? null : Number(formPrice.trim());
    if (parsedPrice !== null && (Number.isNaN(parsedPrice) || parsedPrice < 0)) {
      Alert.alert("Validation", "Please enter a valid selling price.");
      return;
    }

    await upsertProduct({
      id: editingId ?? undefined,
      name: formName.trim(),
      category_id: formCategoryId,
      selling_price: parsedPrice,
      unit: formUnit.trim() || "Pcs",
      local_image_uri: formImageUri,
    });

    setModalVisible(false);
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    syncAllPending().catch(() => {});
  };

  const handleDeleteProduct = (product: Product) => {
    Alert.alert("Delete Product", `Remove "${product.name}" from catalogue?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await softDeleteProduct(product.id);
          setProductQty(product, 0);
          queryClient.invalidateQueries({ queryKey: ["products"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
          syncAllPending().catch(() => {});
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-bgLight">
      {/* Search + Add Product Header */}
      <View className="bg-white px-4 pt-3 pb-2 border-b border-slate-200">
        <View className="flex-row items-center gap-2 mb-3">
          <View className="flex-1 flex-row items-center bg-slate-100 rounded-xl px-3 py-2">
            <Ionicons name="search-outline" size={18} color="#64748B" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search products..."
              placeholderTextColor="#94A3B8"
              className="flex-1 ml-2 text-slate-900 text-sm"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={openAddModal}
            className="bg-navy px-3.5 py-2.5 rounded-xl flex-row items-center gap-1"
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text className="text-white font-semibold text-xs">ADD</Text>
          </TouchableOpacity>
        </View>

        {/* Category Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="pb-1">
          <TouchableOpacity
            onPress={() => setSelectedCategory(null)}
            className={`px-3.5 py-1.5 rounded-full mr-2 ${
              selectedCategory === null ? "bg-navy" : "bg-slate-100"
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                selectedCategory === null ? "text-white" : "text-slate-700"
              }`}
            >
              All
            </Text>
          </TouchableOpacity>
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              onPress={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full mr-2 ${
                selectedCategory === cat.id ? "bg-navy" : "bg-slate-100"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  selectedCategory === cat.id ? "text-white" : "text-slate-700"
                }`}
              >
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Product List */}
      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 14, paddingBottom: items.length > 0 ? 96 : 24 }}
        renderItem={({ item }) => {
          const qty = getCartQty(item.id);
          return (
            <View className="bg-white rounded-2xl p-3.5 mb-2.5 border border-slate-200 flex-row items-center">
              {/* Photo or Placeholder */}
              {item.local_image_uri ? (
                <Image
                  source={{ uri: item.local_image_uri }}
                  className="w-14 h-14 rounded-xl bg-slate-100 mr-3"
                />
              ) : (
                <View className="w-14 h-14 rounded-xl bg-slate-100 items-center justify-center mr-3">
                  <Ionicons name="cube-outline" size={24} color="#64748B" />
                </View>
              )}

              {/* Info */}
              <View className="flex-1 mr-2">
                <Text className="text-slate-900 font-bold text-sm" numberOfLines={2}>
                  {item.name}
                </Text>
                <Text className="text-slate-400 text-[11px] mt-0.5">
                  {item.category_name} • {item.unit}
                </Text>
                <View className="flex-row items-center gap-3 mt-1">
                  {item.selling_price !== null ? (
                    <Text className="text-navy font-bold text-sm">
                      {formatINR(item.selling_price)}
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={() => openEditModal(item)}>
                      <Text className="text-amber-600 font-semibold text-xs">
                        Price not set • Tap to set
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity onPress={() => openEditModal(item)} className="p-1">
                    <Ionicons name="create-outline" size={16} color="#2563EB" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeleteProduct(item)} className="p-1">
                    <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Cart Quantity Stepper */}
              <View className="flex-row items-center bg-slate-100 rounded-xl px-1.5 py-1">
                <TouchableOpacity
                  onPress={() => setProductQty(item, Math.max(0, qty - 1))}
                  className="w-7 h-7 items-center justify-center"
                >
                  <Ionicons name="remove" size={16} color="#142B55" />
                </TouchableOpacity>
                <Text className="w-7 text-center font-bold text-slate-900 text-sm">{qty}</Text>
                <TouchableOpacity
                  onPress={() => setProductQty(item, qty + 1)}
                  className="w-7 h-7 items-center justify-center"
                >
                  <Ionicons name="add" size={16} color="#142B55" />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Floating Cart Bar */}
      {items.length > 0 && (
        <TouchableOpacity
          onPress={() => router.push("/create-bill")}
          activeOpacity={0.9}
          className="absolute bottom-4 left-4 right-4 bg-navy rounded-2xl px-5 py-4 flex-row items-center justify-between"
        >
          <View className="flex-row items-center gap-2.5">
            <Ionicons name="cart-outline" size={22} color="#FFFFFF" />
            <Text className="text-white font-bold text-sm">
              Cart ({items.length} {items.length === 1 ? "Item" : "Items"})
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <Text className="text-white font-bold text-base">{formatINR(billSummary.subtotal)}</Text>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
      )}

      {/* Add / Edit Product Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-3xl p-5 max-h-[90%]">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-slate-900 text-lg font-bold">
                {editingId ? "Edit Product" : "Add New Product"}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Photo Picker */}
              <View className="items-center mb-4">
                {formImageUri ? (
                  <Image source={{ uri: formImageUri }} className="w-24 h-24 rounded-2xl mb-2" />
                ) : (
                  <View className="w-24 h-24 rounded-2xl bg-slate-100 items-center justify-center mb-2">
                    <Ionicons name="image-outline" size={32} color="#94A3B8" />
                  </View>
                )}
                <View className="flex-row gap-2">
                  <TouchableOpacity
                    onPress={handlePickGallery}
                    className="bg-slate-100 px-3 py-1.5 rounded-lg flex-row items-center gap-1"
                  >
                    <Ionicons name="images-outline" size={15} color="#142B55" />
                    <Text className="text-navy text-xs font-semibold">Gallery</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleCaptureCamera}
                    className="bg-slate-100 px-3 py-1.5 rounded-lg flex-row items-center gap-1"
                  >
                    <Ionicons name="camera-outline" size={15} color="#142B55" />
                    <Text className="text-navy text-xs font-semibold">Camera</Text>
                  </TouchableOpacity>
                  {formImageUri && (
                    <TouchableOpacity
                      onPress={handleRemovePhoto}
                      className="bg-red-50 px-3 py-1.5 rounded-lg flex-row items-center gap-1"
                    >
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                      <Text className="text-red-600 text-xs font-semibold">Remove</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <Text className="text-slate-700 text-xs font-semibold mb-1">Product Name *</Text>
              <TextInput
                value={formName}
                onChangeText={setFormName}
                placeholder="Enter product name"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 mb-3"
              />

              <Text className="text-slate-700 text-xs font-semibold mb-1">Category *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                {categories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setFormCategoryId(cat.id)}
                    className={`px-3 py-2 rounded-xl mr-2 border ${
                      formCategoryId === cat.id
                        ? "bg-navy border-navy"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        formCategoryId === cat.id ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View className="flex-row gap-3 mb-4">
                <View className="flex-1">
                  <Text className="text-slate-700 text-xs font-semibold mb-1">
                    Selling Price (₹)
                  </Text>
                  <TextInput
                    value={formPrice}
                    onChangeText={setFormPrice}
                    placeholder="Optional"
                    keyboardType="decimal-pad"
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
                  />
                </View>
                <View className="w-28">
                  <Text className="text-slate-700 text-xs font-semibold mb-1">Unit</Text>
                  <TextInput
                    value={formUnit}
                    onChangeText={setFormUnit}
                    placeholder="Pcs"
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={handleSaveProduct}
                className="bg-navy rounded-xl py-3.5 items-center mb-2"
              >
                <Text className="text-white font-bold text-base">Save Product</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
