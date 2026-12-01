const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const CATEGORIES_FILE = path.join(DATA_DIR, 'categories.json');
const MENUS_FILE = path.join(DATA_DIR, 'menus.json');
const TRANSACTIONS_FILE = path.join(DATA_DIR, 'transactions.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function defaultCategories() {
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

function defaultMenus() {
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

function defaultTransactions() {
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

function defaultOrders() {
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

function ensureStoreFile(filePath, seedFn) {
  ensureDir();
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(seedFn(), null, 2), 'utf8');
  }
}

function readStore(filePath, seedFn) {
  ensureStoreFile(filePath, seedFn);
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return seedFn();
  }
}

function writeStore(filePath, data) {
  ensureDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function initAllStores() {
  ensureStoreFile(USERS_FILE, () => []);
  ensureStoreFile(CATEGORIES_FILE, defaultCategories);
  ensureStoreFile(MENUS_FILE, defaultMenus);
  ensureStoreFile(TRANSACTIONS_FILE, defaultTransactions);
  ensureStoreFile(ORDERS_FILE, defaultOrders);
}

module.exports = {
  getTodayIso,
  initAllStores,
  defaultCategories,
  defaultMenus,
  readUsers: () => readStore(USERS_FILE, () => []),
  writeUsers: (data) => writeStore(USERS_FILE, data),
  readCategories: () => readStore(CATEGORIES_FILE, defaultCategories),
  writeCategories: (data) => writeStore(CATEGORIES_FILE, data),
  readMenus: () => readStore(MENUS_FILE, defaultMenus),
  writeMenus: (data) => writeStore(MENUS_FILE, data),
  readTransactions: () => readStore(TRANSACTIONS_FILE, defaultTransactions),
  writeTransactions: (data) => writeStore(TRANSACTIONS_FILE, data),
  readOrders: () => readStore(ORDERS_FILE, defaultOrders),
  writeOrders: (data) => writeStore(ORDERS_FILE, data),
};
