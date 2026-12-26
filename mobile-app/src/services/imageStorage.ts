import { Platform } from "react-native";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";

const PRODUCT_IMG_DIR = `${FileSystem.documentDirectory ?? ""}product_images/`;

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(PRODUCT_IMG_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PRODUCT_IMG_DIR, { intermediates: true });
  }
}

async function persistLocally(tempUri: string, productId: string): Promise<string> {
  if (Platform.OS === "web" || !FileSystem.documentDirectory) {
    return tempUri;
  }
  await ensureDir();
  const ext = tempUri.split(".").pop()?.split("?")[0] || "jpg";
  const dest = `${PRODUCT_IMG_DIR}${productId}_${Date.now()}.${ext}`;
  await FileSystem.copyAsync({ from: tempUri, to: dest });
  return dest;
}

export async function pickProductPhotoFromGallery(productId: string): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error("Gallery permission is required to select a product photo.");
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
  });
  if (result.canceled || !result.assets?.[0]?.uri) return null;
  return persistLocally(result.assets[0].uri, productId);
}

export async function captureProductPhotoFromCamera(productId: string): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    throw new Error("Camera permission is required to capture a product photo.");
  }
  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
  });
  if (result.canceled || !result.assets?.[0]?.uri) return null;
  return persistLocally(result.assets[0].uri, productId);
}

export async function removeLocalPhoto(uri: string | null | undefined): Promise<void> {
  if (!uri || Platform.OS === "web" || !FileSystem.documentDirectory) return;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch {
    // Ignore missing local file
  }
}
