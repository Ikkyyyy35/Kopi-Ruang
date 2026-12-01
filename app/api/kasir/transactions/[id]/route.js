import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { readBodySafe, requireKasir } from '@/lib/auth';

export async function PUT(req, context) {
  const { errorResponse } = await requireKasir();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await readBodySafe(req);
    const transactions = store.readTransactions();
    const idx = transactions.findIndex((t) => t.id === id);
    if (idx === -1) {
      return NextResponse.json(
        { ok: false, message: 'Transaksi tidak ditemukan.' },
        { status: 404 }
      );
    }

    const nextOrderStatus =
      body.orderStatus === 'Selesai' || body.orderStatus === 'Diproses'
        ? body.orderStatus
        : transactions[idx].orderStatus;
    const nextPay =
      body.paymentStatus === 'Lunas' || body.paymentStatus === 'Belum Bayar'
        ? body.paymentStatus
        : transactions[idx].paymentStatus;
    const method = store.ALLOWED_METHODS.includes(body.method)
      ? body.method
      : transactions[idx].method;

    transactions[idx] = {
      ...transactions[idx],
      orderStatus: nextOrderStatus,
      paymentStatus: nextPay,
      method,
    };
    store.writeTransactions(transactions);

    if (transactions[idx].orderId) {
      const orders = store.readOrders();
      const oIdx = orders.findIndex((o) => o.id === transactions[idx].orderId);
      if (oIdx !== -1) {
        orders[oIdx] = {
          ...orders[oIdx],
          status: nextOrderStatus,
          paymentStatus: nextPay,
        };
        store.writeOrders(orders);
      }
    }

    return NextResponse.json({ ok: true, transaction: transactions[idx] });
  } catch (err) {
    return NextResponse.json({ ok: false, message: err.message }, { status: 400 });
  }
}
