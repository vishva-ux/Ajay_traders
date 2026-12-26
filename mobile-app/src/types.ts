export type TaxType = "CGST_SGST" | "IGST";
export type SyncStatus = "pending" | "synced" | "failed";

export interface Category {
  id: number;
  name: string;
  display_order: number;
}

export interface Product {
  id: string;
  name: string;
  category_id: number;
  category_name: string;
  selling_price: number | null;
  unit: string;
  local_image_uri: string | null;
  remote_image_url: string | null;
  is_active: number;
  sync_status: SyncStatus;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  product_id: string | null;
  product_name: string;
  unit: string;
  quantity: number;
  rate: number;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  product_id: string | null;
  sl_no: number;
  product_name: string;
  unit: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface Invoice {
  id: string;
  client_invoice_id: string;
  invoice_number: string;
  invoice_date: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  customer_address: string | null;
  subtotal: number;
  total_quantity: number;
  tax_type: TaxType;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  round_off_enabled: boolean;
  round_off_amount: number;
  grand_total: number;
  amount_in_words: string;
  sync_status: SyncStatus;
  sync_error: string | null;
  created_at: string;
  items: InvoiceItem[];
}

export interface BusinessSettings {
  business_name: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  default_gst_rate: number;
  default_tax_type: TaxType;
  invoice_prefix: string;
  next_invoice_seq: number;
  api_base_url: string;
}
