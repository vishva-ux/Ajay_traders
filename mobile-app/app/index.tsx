import { useEffect, useRef } from "react";
import { Animated, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export default function SplashScreen() {
  const router = useRouter();
  const scaleAnim = useRef(new Animated.Value(0.7)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      router.replace("/dashboard");
    }, 2000);

    return () => clearTimeout(timer);
  }, [router, scaleAnim, opacityAnim]);

  return (
    <View className="flex-1 bg-navy items-center justify-center px-6">
      <Animated.View
        style={{ transform: [{ scale: scaleAnim }], opacity: opacityAnim }}
        className="items-center"
      >
        <View className="w-24 h-24 rounded-3xl bg-white/10 border border-white/20 items-center justify-center mb-5">
          <MaterialCommunityIcons name="storefront-outline" size={54} color="#FFFFFF" />
        </View>
        <Text className="text-white text-3xl font-bold tracking-wide">Ajay Traders</Text>
        <Text className="text-blue-200 text-base mt-1 font-medium">Billing & Invoicing</Text>
      </Animated.View>

      <View className="absolute bottom-14 flex-row gap-2">
        <View className="w-2.5 h-2.5 rounded-full bg-white" />
        <View className="w-2.5 h-2.5 rounded-full bg-white/40" />
        <View className="w-2.5 h-2.5 rounded-full bg-white/40" />
      </View>
    </View>
  );
}
