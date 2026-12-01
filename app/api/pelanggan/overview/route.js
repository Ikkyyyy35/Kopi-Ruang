import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { requirePelanggan, sanitizeUser } from '@/lib/auth';

export async function GET() {
  const { session, errorResponse } = await requirePelanggan();
  if (errorResponse) return errorResponse;

  store.initAllStores();
  const users = store.readUsers();
  const userRecord = users.find((u) => u.id === session.id) || session;
  const categories = store.readCategories();
  const menus = store.readMenus();
  const allOrders = store.readOrders();
  const transactions = store.readTransactions();

  const myOrders = allOrders.filter(
    (o) =>
      o.customerId === session.id ||
      String(o.customer || '').toLowerCase() ===
        String(userRecord.name || session.name).toLowerCase()
  );

  return NextResponse.json({
    ok: true,
    user: sanitizeUser(userRecord),
    categories,
    menus,
    orders: myOrders,
    nextOrderId: store.generateNextOrderId(allOrders, transactions),
  });
}
