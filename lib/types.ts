export type UserRole = 'Pelanggan' | 'Kasir' | 'Admin';

export type PaymentMethod = 'QRIS' | 'Tunai' | 'Transfer Bank';

export type OrderStatus = 'Menunggu' | 'Diproses' | 'Selesai' | 'Dibatalkan';

export type PaymentStatus = 'Lunas' | 'Belum Bayar';

export interface PublicUser {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  phone?: string;
  email?: string;
  active?: boolean;
  createdAt?: string;
}

export interface UserRecord extends PublicUser {
  passwordHash: string;
}

export interface SessionPayload {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  exp: number;
}

export interface Category {
  id: string;
  name: string;
  description: string;
}

export interface MenuItem {
  id: string;
  name: string;
  categoryId: string;
  price: number;
  stock: number;
  visual?: string;
  image?: string;
}

export interface OrderLineItem {
  menuId: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  date: string;
  time: string;
  customerId?: string;
  customer: string;
  source?: string;
  method?: PaymentMethod;
  note?: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  total: number;
  items: OrderLineItem[];
}

export interface Transaction {
  id: string;
  orderId?: string;
  date: string;
  time: string;
  customer: string;
  cashier: string;
  total: number;
  method: PaymentMethod;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  note?: string;
  items: OrderLineItem[];
}

export interface CartItem {
  menuId: string;
  name: string;
  price: number;
  qty: number;
}

export interface CustomerSummary {
  id: string;
  name: string;
  username: string;
}

export interface ApiResponseBase {
  ok: boolean;
  message?: string;
}
