import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  Category,
  MenuItem,
  Order,
  OrderLineItem,
  PaymentMethod,
  Transaction,
  UserRecord,
} from '@/lib/types';

declare global {
  var __kopiRuangUseTmp: boolean | undefined;
}

export const ALLOWED_METHODS: readonly PaymentMethod[] = ['QRIS', 'Tunai', 'Transfer Bank'];

export const DEFAULT_IMAGE_BY_CAT: Record<string, string> = {
  cat_kopi: '/images/menu/cafe-latte.svg',
  cat_nonkopi: '/images/menu/es-teh.svg',
  cat_makanan: '/images/menu/nasi-goreng.svg',
  cat_camilan: '/images/menu/roti-bakar.svg',
};

function primaryFile(fileName: string): string {
  return path.join(process.cwd(), 'data', fileName);
}

function tmpFile(fileName: string): string {
  return path.join(/*turbopackIgnore: true*/ os.tmpdir(), 'kopi-ruang-data', fileName);
}

function isUsingTmp(): boolean {
  return Boolean(globalThis.__kopiRuangUseTmp);
}

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(/*turbopackIgnore: true*/ dirPath)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ dirPath, { recursive: true });
  }
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatNowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function defaultCategories(): Category[] {
  return [
    {
      id: 'cat_kopi',
      name: 'Kopi',
      description: 'Minuman berbahan dasar espresso dan kopi.',
    },
    {
      id: 'cat_nonkopi',
      name: 'Non Kopi',
      description: 'Minuman tanpa kandungan kopi.',
    },
    {
      id: 'cat_makanan',
      name: 'Makanan',
      description: 'Menu makanan utama dan berat.',
    },
    {
      id: 'cat_camilan',
      name: 'Cemilan',
      description: 'Makanan ringan dan pendamping minuman.',
    },
  ];
}

export function defaultMenus(): MenuItem[] {
  return [
    // Kopi (9)
    { id: 'mnu_1', name: 'Espresso', categoryId: 'cat_kopi', price: 18000, stock: 24, visual: 'espresso', image: '/images/menu/espresso.svg' },
    { id: 'mnu_2', name: 'Cappucino', categoryId: 'cat_kopi', price: 25000, stock: 18, visual: 'cappucino', image: '/images/menu/cappucino.svg' },
    { id: 'mnu_3', name: 'Cafe Latte', categoryId: 'cat_kopi', price: 25000, stock: 15, visual: 'cafe-latte', image: '/images/menu/cafe-latte.svg' },
    { id: 'mnu_4', name: 'Americano', categoryId: 'cat_kopi', price: 20000, stock: 22, visual: 'americano', image: '/images/menu/americano.svg' },
    { id: 'mnu_5', name: 'Kopi Susu Gula Aren', categoryId: 'cat_kopi', price: 23000, stock: 20, visual: 'kopi-susu-gula-aren', image: '/images/menu/kopi-susu-gula-aren.svg' },
    { id: 'mnu_6', name: 'Mocha', categoryId: 'cat_kopi', price: 27000, stock: 14, visual: 'mocha', image: '/images/menu/mocha.svg' },
    { id: 'mnu_7', name: 'Caramel Macchiato', categoryId: 'cat_kopi', price: 29000, stock: 12, visual: 'caramel-macchiato', image: '/images/menu/caramel-macchiato.svg' },
    { id: 'mnu_8', name: 'V60', categoryId: 'cat_kopi', price: 26000, stock: 16, visual: 'v60', image: '/images/menu/v60.svg' },
    { id: 'mnu_9', name: 'Affogato', categoryId: 'cat_kopi', price: 28000, stock: 10, visual: 'affogato', image: '/images/menu/affogato.svg' },

    // Non Kopi (6)
    { id: 'mnu_10', name: 'Es Teh', categoryId: 'cat_nonkopi', price: 8000, stock: 30, visual: 'es-teh', image: '/images/menu/es-teh.svg' },
    { id: 'mnu_11', name: 'Chocolate', categoryId: 'cat_nonkopi', price: 22000, stock: 16, visual: 'chocolate', image: '/images/menu/chocolate.svg' },
    { id: 'mnu_12', name: 'Matcha Late', categoryId: 'cat_nonkopi', price: 25000, stock: 14, visual: 'matcha-late', image: '/images/menu/matcha-late.svg' },
    { id: 'mnu_13', name: 'Lemon Tea', categoryId: 'cat_nonkopi', price: 15000, stock: 20, visual: 'lemon-tea', image: '/images/menu/lemon-tea.svg' },
    { id: 'mnu_14', name: 'Red Velvet', categoryId: 'cat_nonkopi', price: 24000, stock: 12, visual: 'red-velvet', image: '/images/menu/red-velvet.svg' },
    { id: 'mnu_15', name: 'Air Mineral', categoryId: 'cat_nonkopi', price: 6000, stock: 40, visual: 'air-mineral', image: '/images/menu/air-mineral.svg' },

    // Makanan (4)
    { id: 'mnu_16', name: 'Nasi Goreng', categoryId: 'cat_makanan', price: 28000, stock: 12, visual: 'nasi-goreng', image: '/images/menu/nasi-goreng.svg' },
    { id: 'mnu_17', name: 'Mie Goreng', categoryId: 'cat_makanan', price: 25000, stock: 14, visual: 'mie-goreng', image: '/images/menu/mie-goreng.svg' },
    { id: 'mnu_18', name: 'Chicken Rice Bowl', categoryId: 'cat_makanan', price: 32000, stock: 10, visual: 'chicken-rice-bowl', image: '/images/menu/chicken-rice-bowl.svg' },
    { id: 'mnu_19', name: 'Spaghetti Bolognese', categoryId: 'cat_makanan', price: 35000, stock: 8, visual: 'spaghetti-bolognese', image: '/images/menu/spaghetti-bolognese.svg' },

    // Cemilan (5)
    { id: 'mnu_20', name: 'Roti Bakar', categoryId: 'cat_camilan', price: 15000, stock: 15, visual: 'roti-bakar', image: '/images/menu/roti-bakar.svg' },
    { id: 'mnu_21', name: 'Kentang Goreng', categoryId: 'cat_camilan', price: 18000, stock: 20, visual: 'kentang-goreng', image: '/images/menu/kentang-goreng.svg' },
    { id: 'mnu_22', name: 'Pisang Goreng', categoryId: 'cat_camilan', price: 16000, stock: 14, visual: 'pisang-goreng', image: '/images/menu/pisang-goreng.svg' },
    { id: 'mnu_23', name: 'Cireng', categoryId: 'cat_camilan', price: 14000, stock: 18, visual: 'cireng', image: '/images/menu/cireng.svg' },
    { id: 'mnu_24', name: 'Donat Gula', categoryId: 'cat_camilan', price: 12000, stock: 22, visual: 'donat-gula', image: '/images/menu/donat-gula.svg' },
  ];
}

export function defaultTransactions(): Transaction[] {
  const today = getTodayIso();
  const compactDate = today.slice(2).replace(/-/g, '');
  return [
    {
      id: `TRX-${compactDate}-006`,
      orderId: 'ORD-014',
      date: today,
      time: '14:46',
      customer: 'Dina Aulia',
      cashier: 'Siti Rahma',
      total: 68000,
      method: 'QRIS',
      orderStatus: 'Selesai',
      paymentStatus: 'Lunas',
      items: [
        { menuId: 'mnu_2', name: 'Cappucino', price: 25000, qty: 2 },
        { menuId: 'mnu_21', name: 'Kentang Goreng', price: 18000, qty: 1 },
      ],
    },
    {
      id: `TRX-${compactDate}-005`,
      orderId: 'ORD-013',
      date: today,
      time: '14:35',
      customer: 'Raka Putra',
      cashier: 'Budi Santoso',
      total: 43000,
      method: 'Tunai',
      orderStatus: 'Selesai',
      paymentStatus: 'Lunas',
      items: [
        { menuId: 'mnu_3', name: 'Cafe Latte', price: 25000, qty: 1 },
        { menuId: 'mnu_21', name: 'Kentang Goreng', price: 18000, qty: 1 },
      ],
    },
    {
      id: `TRX-${compactDate}-004`,
      orderId: 'ORD-012',
      date: today,
      time: '14:24',
      customer: 'Nabila Sari',
      cashier: 'Siti Rahma',
      total: 75000,
      method: 'Transfer Bank',
      orderStatus: 'Selesai',
      paymentStatus: 'Lunas',
      items: [
        { menuId: 'mnu_19', name: 'Spaghetti Bolognese', price: 35000, qty: 1 },
        { menuId: 'mnu_12', name: 'Matcha Late', price: 25000, qty: 1 },
        { menuId: 'mnu_20', name: 'Roti Bakar', price: 15000, qty: 1 },
      ],
    },
    {
      id: `TRX-${compactDate}-003`,
      orderId: 'ORD-011',
      date: today,
      time: '14:13',
      customer: 'Fajar Ramadhan',
      cashier: 'Budi Santoso',
      total: 33000,
      method: 'QRIS',
      orderStatus: 'Diproses',
      paymentStatus: 'Belum Bayar',
      items: [
        { menuId: 'mnu_10', name: 'Es Teh', price: 8000, qty: 1 },
        { menuId: 'mnu_17', name: 'Mie Goreng', price: 25000, qty: 1 },
      ],
    },
    {
      id: `TRX-${compactDate}-002`,
      orderId: 'ORD-010',
      date: today,
      time: '13:52',
      customer: 'Maya Putri',
      cashier: 'Siti Rahma',
      total: 52000,
      method: 'Tunai',
      orderStatus: 'Selesai',
      paymentStatus: 'Lunas',
      items: [
        { menuId: 'mnu_4', name: 'Americano', price: 20000, qty: 1 },
        { menuId: 'mnu_18', name: 'Chicken Rice Bowl', price: 32000, qty: 1 },
      ],
    },
  ];
}

export function defaultOrders(): Order[] {
  const today = getTodayIso();
  return [
    {
      id: 'ORD-015',
      date: today,
      time: '14:42',
      customer: 'Dina Aulia',
      source: 'Pelanggan',
      note: 'Less ice untuk Es Teh',
      status: 'Diproses',
      paymentStatus: 'Belum Bayar',
      total: 65000,
      items: [
        { menuId: 'mnu_2', name: 'Cappucino', price: 25000, qty: 2 },
        { menuId: 'mnu_20', name: 'Roti Bakar', price: 15000, qty: 1 },
      ],
    },
    {
      id: 'ORD-016',
      date: today,
      time: '14:50',
      customer: 'Rizal Pratama',
      source: 'Pelanggan',
      note: 'Meja 4',
      status: 'Menunggu',
      paymentStatus: 'Belum Bayar',
      total: 51000,
      items: [
        { menuId: 'mnu_5', name: 'Kopi Susu Gula Aren', price: 23000, qty: 1 },
        { menuId: 'mnu_16', name: 'Nasi Goreng', price: 28000, qty: 1 },
      ],
    },
    {
      id: 'ORD-009',
      date: today,
      time: '10:16',
      customer: 'Dina Aulia',
      source: 'Pelanggan',
      note: '',
      status: 'Selesai',
      paymentStatus: 'Lunas',
      total: 41000,
      items: [
        { menuId: 'mnu_3', name: 'Cafe Latte', price: 25000, qty: 1 },
        { menuId: 'mnu_22', name: 'Pisang Goreng', price: 16000, qty: 1 },
      ],
    },
    {
      id: 'ORD-004',
      date: today,
      time: '09:35',
      customer: 'Dina Aulia',
      source: 'Pelanggan',
      note: '',
      status: 'Selesai',
      paymentStatus: 'Lunas',
      total: 25000,
      items: [
        { menuId: 'mnu_12', name: 'Matcha Late', price: 25000, qty: 1 },
      ],
    },
  ];
}

function isReadOnlyFsErr(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  return code === 'EROFS' || code === 'EACCES' || code === 'EPERM';
}

function switchToTmpDir(): void {
  if (globalThis.__kopiRuangUseTmp) return;
  globalThis.__kopiRuangUseTmp = true;
  const primaryDir = path.join(process.cwd(), 'data');
  const tmpDir = path.join(/*turbopackIgnore: true*/ os.tmpdir(), 'kopi-ruang-data');
  ensureDir(tmpDir);
  if (fs.existsSync(primaryDir)) {
    for (const f of fs.readdirSync(primaryDir)) {
      const dest = tmpFile(f);
      if (!fs.existsSync(/*turbopackIgnore: true*/ dest)) {
        fs.copyFileSync(primaryFile(f), dest);
      }
    }
  }
}

function activeFile(fileName: string): string {
  return isUsingTmp() ? tmpFile(fileName) : primaryFile(fileName);
}

function ensureStoreFile<T>(fileName: string, seedFn: () => T): void {
  const filePath = activeFile(fileName);
  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    try {
      ensureDir(
        isUsingTmp()
          ? path.join(/*turbopackIgnore: true*/ os.tmpdir(), 'kopi-ruang-data')
          : path.join(process.cwd(), 'data')
      );
      fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(seedFn(), null, 2), 'utf8');
    } catch (err) {
      if (isReadOnlyFsErr(err)) {
        switchToTmpDir();
        const fallbackPath = tmpFile(fileName);
        if (!fs.existsSync(/*turbopackIgnore: true*/ fallbackPath)) {
          fs.writeFileSync(/*turbopackIgnore: true*/ fallbackPath, JSON.stringify(seedFn(), null, 2), 'utf8');
        }
      } else {
        throw err;
      }
    }
  }
}

function readStore<T>(fileName: string, seedFn: () => T): T {
  ensureStoreFile(fileName, seedFn);
  try {
    return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ activeFile(fileName), 'utf8')) as T;
  } catch {
    return seedFn();
  }
}

function writeStore<T>(fileName: string, data: T): void {
  try {
    ensureDir(
      isUsingTmp()
        ? path.join(/*turbopackIgnore: true*/ os.tmpdir(), 'kopi-ruang-data')
        : path.join(process.cwd(), 'data')
    );
    fs.writeFileSync(/*turbopackIgnore: true*/ activeFile(fileName), JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    if (isReadOnlyFsErr(err)) {
      switchToTmpDir();
      fs.writeFileSync(/*turbopackIgnore: true*/ tmpFile(fileName), JSON.stringify(data, null, 2), 'utf8');
    } else {
      throw err;
    }
  }
}

export const readUsers = (): UserRecord[] => readStore<UserRecord[]>('users.json', () => []);
export const writeUsers = (data: UserRecord[]): void => writeStore('users.json', data);
export const readCategories = (): Category[] => readStore<Category[]>('categories.json', defaultCategories);
export const writeCategories = (data: Category[]): void => writeStore('categories.json', data);
export const readMenus = (): MenuItem[] => readStore<MenuItem[]>('menus.json', defaultMenus);
export const writeMenus = (data: MenuItem[]): void => writeStore('menus.json', data);
export const readTransactions = (): Transaction[] => readStore<Transaction[]>('transactions.json', defaultTransactions);
export const writeTransactions = (data: Transaction[]): void => writeStore('transactions.json', data);
export const readOrders = (): Order[] => readStore<Order[]>('orders.json', defaultOrders);
export const writeOrders = (data: Order[]): void => writeStore('orders.json', data);

export function initAllStores(): void {
  ensureStoreFile('users.json', () => []);
  ensureStoreFile('categories.json', defaultCategories);
  ensureStoreFile('menus.json', defaultMenus);
  ensureStoreFile('transactions.json', defaultTransactions);
  ensureStoreFile('orders.json', defaultOrders);
}

export function generateNextOrderId(orders: Order[], transactions: Transaction[]): string {
  const allIds = [
    ...orders.map((o) => o.id),
    ...transactions.map((t) => t.orderId).filter((id): id is string => Boolean(id)),
  ];
  let maxNum = 15;
  for (const id of allIds) {
    const m = String(id).match(/^ORD-(\d+)$/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `ORD-${String(maxNum + 1).padStart(3, '0')}`;
}

export function generateNextTxId(transactions: Transaction[], dateStr: string): string {
  const compact = dateStr.slice(2).replace(/-/g, '');
  let maxSeq = 0;
  for (const tx of transactions) {
    const m = String(tx.id).match(new RegExp(`^TRX-${compact}-(\\d+)$`));
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  return `TRX-${compact}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export interface ProcessLineItemsResult {
  lineItems?: OrderLineItem[];
  total?: number;
  menus?: MenuItem[];
  error?: { status: number; message: string };
}

export function processOrderLineItems(
  reqItemsInput: unknown,
  emptyMessage: string
): ProcessLineItemsResult {
  const reqItems = Array.isArray(reqItemsInput) ? reqItemsInput : [];
  if (reqItems.length === 0) {
    return { error: { status: 400, message: emptyMessage } };
  }

  const menus = readMenus();
  const lineItems: OrderLineItem[] = [];
  let total = 0;

  for (const rawItem of reqItems) {
    const reqItem = (rawItem ?? {}) as { menuId?: unknown; qty?: unknown };
    const qty = Math.floor(Number(reqItem.qty));
    const menu = menus.find((m) => m.id === reqItem.menuId);
    if (!menu || !Number.isFinite(qty) || qty <= 0) {
      return { error: { status: 400, message: 'Item pesanan tidak valid.' } };
    }
    if (menu.stock < qty) {
      return {
        error: {
          status: 409,
          message: `Stok ${menu.name} tidak mencukupi (sisa ${menu.stock} porsi).`,
        },
      };
    }
    menu.stock -= qty;
    lineItems.push({
      menuId: menu.id,
      name: menu.name,
      price: Number(menu.price),
      qty,
    });
    total += Number(menu.price) * qty;
  }

  writeMenus(menus);
  return { lineItems, total, menus };
}

export function isAllowedPaymentMethod(method: unknown): method is PaymentMethod {
  return typeof method === 'string' && (ALLOWED_METHODS as readonly string[]).includes(method);
}
