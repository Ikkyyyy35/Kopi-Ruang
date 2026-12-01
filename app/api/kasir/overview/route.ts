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
import { requireKasir } from '@/lib/auth';
import type { CustomerSummary } from '@/lib/types';

export async function GET() {
  const { errorResponse } = await requireKasir();
  if (errorResponse) return errorResponse;

  initAllStores();
  const categories = readCategories();
  const menus = readMenus();
  const orders = readOrders();
  const transactions = readTransactions();
  const customers: CustomerSummary[] = readUsers()
    .filter((u) => u.role === 'Pelanggan' && u.active !== false)
    .map((u) => ({ id: u.id, name: u.name, username: u.username }));

  return NextResponse.json({
    ok: true,
    categories,
    menus,
    orders,
    transactions,
    customers,
    nextOrderId: generateNextOrderId(orders, transactions),
  });
}
