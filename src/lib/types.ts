export type Role = 'admin' | 'staff' | 'guest';

export interface User {
  id: number;
  name: string;
  role: Role;
  avatar_color: string;
  is_active?: number;
  created_at?: string;
}

export interface PaymentMethodConfig {
  id: string;
  name: string;
  icon: 'banknote' | 'credit-card' | 'landmark' | 'calendar-clock' | 'gift' | 'wallet';
  color: string;
  enabled: boolean;
}

export interface DeliveryServiceConfig {
  id: string;
  name: string;
  color: string;
  enabled: boolean;
}

export type PaymentStatus = 'paid_full' | 'partial' | 'cod' | 'unpaid';
export type PrinterProfile = '48mm' | '52mm' | '58mm' | '80mm' | 'A4' | 'A5';

export interface Product {
  id: number;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  cost_price: number | null;
  sale_price: number;
  stock_qty: number;
  min_stock: number;
  status: 'active' | 'reserved' | 'discontinued';
  unit: string;
  image_data?: string;
  updated_at: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string;
  social_handle: string;
  address: string;
  notes: string;
  total_spent: number;
  last_purchase_at: string | null;
  loyalty_points?: number;
  loyalty_discount_pct?: number;
  is_vip?: number;
  created_at: string;
}

export interface LoyaltyTransaction {
  id: number;
  customer_id: number;
  customer_name?: string;
  customer_phone?: string;
  order_id: number | null;
  order_number: string | null;
  type: 'earn' | 'spend' | 'adjust';
  points: number;
  amount: number;
  description: string;
  created_at: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact_name: string;
  phone: string;
  email: string;
  payment_terms: string;
  notes: string;
  balance: number;
  created_at: string;
}

export type OrderStatus = 'draft' | 'new' | 'paid' | 'completed' | 'cancelled';

export interface OrderItem {
  id?: number;
  product_id: number | null;
  product_name: string;
  sku?: string;
  qty: number;
  unit_price: number;
  unit_cost?: number | null;
  discount?: number;
}

export interface OrderPaymentEntry {
  id: number;
  method: string;
  type: 'full' | 'prepay' | 'partial' | 'cod';
  amount: number;
  date?: string;
}

export interface Order {
  id: number;
  order_number: string;
  customer_id: number | null;
  customer_name?: string | null;
  customer_name_override?: string;
  user_id: number | null;
  user_name?: string | null;
  source?: string;
  status: OrderStatus;
  custom_status_label?: string;
  payment_method: string;
  payment_status?: PaymentStatus;
  paid_amount?: number;
  payments_json?: string;
  subtotal: number;
  discount: number;
  loyalty_discount?: number;
  loyalty_points_used?: number;
  loyalty_points_earned?: number;
  delivery_cost?: number;
  gift_wrap_cost?: number;
  total: number;
  total_cost: number | null;
  delivery_enabled?: number;
  delivery_service?: string;
  delivery_type?: 'branch' | 'courier';
  delivery_tracking?: string;
  delivery_address?: string;
  recipient_name?: string;
  recipient_phone?: string;
  notes: string;
  stock_deducted: number;
  created_at: string;
  items: OrderItem[];
}

export interface PurchaseItem {
  id?: number;
  product_id: number | null;
  product_name: string;
  qty: number;
  unit_cost: number;
}

export interface Purchase {
  id: number;
  supplier_id: number | null;
  supplier_name?: string | null;
  user_id: number | null;
  user_name?: string | null;
  doc_number: string;
  total: number;
  status: 'draft' | 'received' | 'cancelled';
  notes: string;
  created_at: string;
  items: PurchaseItem[];
}

export interface Stocktake {
  id: number;
  title: string;
  user_id: number | null;
  user_name?: string | null;
  status: 'in_progress' | 'pending_review' | 'approved';
  blind_mode: number;
  total_expected_qty: number;
  total_actual_qty: number;
  scanner_count: number;
  manual_count: number;
  closing_comment?: string;
  started_at: string;
  approved_by?: number | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
  items?: StocktakeItem[];
}

export interface StocktakeItem {
  id: number;
  stocktake_id: number;
  product_id: number | null;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  expected_qty: number;
  actual_qty: number;
  cost_price: number;
  sale_price: number;
  scan_source: 'none' | 'scanner' | 'manual';
  is_new_item: number;
  was_restored: number;
  is_discontinued: number;
  updated_at: string;
}

export interface Expense {
  id: number;
  user_id: number | null;
  user_name?: string | null;
  category: string;
  amount: number;
  description: string;
  date: string;
  created_at: string;
}

export interface DocumentRecord {
  id: number;
  title: string;
  type: string;
  file_path: string;
  file_name: string;
  entity_type: string;
  entity_id: number | null;
  created_at: string;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  user_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details_json: string;
  created_at: string;
}

export interface SystemPerfInfo {
  isWeak: boolean;
  recommendedMode: 'performance' | 'full';
  cpuModel: string;
  cpuCores: number;
  ramGb: number;
  gpuName: string;
  hasDiscreteGpu: boolean;
  reasons: string[];
}

export interface BackupEntry {
  name: string;
  path: string;
  sizeBytes: number;
  createdAt: string;
  isAuto: boolean;
}

export type NavSection =
  | 'dashboard'
  | 'sales'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'analytics'
  | 'documents'
  | 'modules'
  | 'network'
  | 'settings';
