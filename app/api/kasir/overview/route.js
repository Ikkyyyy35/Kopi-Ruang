import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { requireKasir } from '@/lib/auth';

export async function GET() {
  const { errorResponse } = await requireKasir();
  if (errorResponse) return errorResponse;

  store.initAllStores();
  const categories = store.readCategories();
  const menus = store.readMenus();
  const orders = store.readOrders();
  const transactions = store.readTransactions();
  const customers = store
    .readUsers()
    .filter((u) => u.role === 'Pelanggan' && u.active !== false)
    .map((u) => ({ id: u.id, name: u.name, username: u.username }));

  return NextResponse.json({
    ok: true,
    categories,
    menus,
    orders,
    transactions,
    customers,
    nextOrderId: store.generateNextOrderId(orders, transactions),
  });
}
