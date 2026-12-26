import { create } from "zustand";
import type { CartItem, Product, TaxType } from "@/src/types";

interface CartState {
  items: CartItem[];
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  taxType: TaxType;
  gstRate: number;
  roundOffEnabled: boolean;

  addProduct: (product: Product) => void;
  setProductQty: (product: Product, qty: number) => void;
  updateItemQty: (index: number, qty: number) => void;
  updateItemRate: (index: number, rate: number) => void;
  removeItem: (index: number) => void;
  setCustomer: (customer: { id?: string | null; name: string; phone?: string; address?: string }) => void;
  setTaxType: (taxType: TaxType) => void;
  setGstRate: (gstRate: number) => void;
  setRoundOffEnabled: (enabled: boolean) => void;
  clearBill: () => void;
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  customerId: null,
  customerName: "",
  customerPhone: "",
  customerAddress: "",
  taxType: "CGST_SGST",
  gstRate: 18,
  roundOffEnabled: true,

  addProduct: (product) =>
    set((state) => {
      const idx = state.items.findIndex((i) => i.product_id === product.id);
      if (idx >= 0) {
        const next = [...state.items];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return { items: next };
      }
      return {
        items: [
          ...state.items,
          {
            product_id: product.id,
            product_name: product.name,
            unit: product.unit || "Pcs",
            quantity: 1,
            rate: product.selling_price ?? 0,
          },
        ],
      };
    }),

  setProductQty: (product, qty) =>
    set((state) => {
      const idx = state.items.findIndex((i) => i.product_id === product.id);
      if (qty <= 0) {
        if (idx < 0) return state;
        return { items: state.items.filter((_, i) => i !== idx) };
      }
      if (idx >= 0) {
        const next = [...state.items];
        next[idx] = { ...next[idx], quantity: qty };
        return { items: next };
      }
      return {
        items: [
          ...state.items,
          {
            product_id: product.id,
            product_name: product.name,
            unit: product.unit || "Pcs",
            quantity: qty,
            rate: product.selling_price ?? 0,
          },
        ],
      };
    }),

  updateItemQty: (index, qty) =>
    set((state) => {
      if (qty <= 0) {
        return { items: state.items.filter((_, i) => i !== index) };
      }
      const next = [...state.items];
      next[index] = { ...next[index], quantity: qty };
      return { items: next };
    }),

  updateItemRate: (index, rate) =>
    set((state) => {
      const next = [...state.items];
      next[index] = { ...next[index], rate: Math.max(0, rate) };
      return { items: next };
    }),

  removeItem: (index) =>
    set((state) => ({ items: state.items.filter((_, i) => i !== index) })),

  setCustomer: (customer) =>
    set({
      customerId: customer.id ?? null,
      customerName: customer.name ?? "",
      customerPhone: customer.phone ?? "",
      customerAddress: customer.address ?? "",
    }),

  setTaxType: (taxType) => set({ taxType }),
  setGstRate: (gstRate) => set({ gstRate: Math.max(0, Math.min(100, gstRate)) }),
  setRoundOffEnabled: (roundOffEnabled) => set({ roundOffEnabled }),

  clearBill: () =>
    set({
      items: [],
      customerId: null,
      customerName: "",
      customerPhone: "",
      customerAddress: "",
    }),
}));
