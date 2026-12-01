import { NextResponse } from 'next/server';
import {
  generateNextOrderId,
  initAllStores,
  readCategories,
  readMenus,
  readOrders,
  readTransactions,
  readUsers,
} from '@/lib/store';
import { requirePelanggan, sanitizeUser } from '@/lib/auth';

export async function GET() {
  const { session, errorResponse } = await requirePelanggan();
  if (errorResponse || !session) return errorResponse!;

  initAllStores();
  const users = readUsers();
  const userRecord = users.find((u) => u.id === session.id) || session;
  const categories = readCategories();
  const menus = readMenus();
  const allOrders = readOrders();
  const transactions = readTransactions();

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
    nextOrderId: generateNextOrderId(allOrders, transactions),
  });
}
