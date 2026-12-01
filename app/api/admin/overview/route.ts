import { NextResponse } from 'next/server';
import {
  getTodayIso,
  initAllStores,
  readCategories,
  readMenus,
  readTransactions,
  readUsers,
} from '@/lib/store';
import { requireAdmin, sanitizeUser } from '@/lib/auth';

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  initAllStores();
  const menus = readMenus();
  const categories = readCategories();
  const users = readUsers().map(sanitizeUser);
  const transactions = readTransactions();
  const today = getTodayIso();

  const todayTx = transactions.filter((t) => t.date === today);
  const paidToday = todayTx.filter((t) => t.paymentStatus === 'Lunas');
  const revenueToday = paidToday.reduce((sum, t) => sum + Number(t.total || 0), 0);

  return NextResponse.json({
    ok: true,
    stats: {
      totalMenus: menus.length,
      availableMenus: menus.filter((m) => Number(m.stock) > 0).length,
      ordersToday: todayTx.length,
      processingToday: todayTx.filter((t) => t.orderStatus !== 'Selesai').length,
      transactionsToday: todayTx.length,
      unpaidToday: todayTx.filter((t) => t.paymentStatus !== 'Lunas').length,
      revenueToday,
      paidCountToday: paidToday.length,
    },
    categories,
    menus,
    users,
    transactions,
  });
}
