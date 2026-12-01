import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { readBodySafe, requireKasir } from '@/lib/auth';

export async function PUT(req, context) {
  const { session, errorResponse } = await requireKasir();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await readBodySafe(req);
    const orders = store.readOrders();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      return NextResponse.json(
        { ok: false, message: 'Pesanan tidak ditemukan.' },
        { status: 404 }
      );
    }

    const allowedStatus = ['Menunggu', 'Diproses', 'Selesai'];
    const nextStatus = allowedStatus.includes(body.status) ? body.status : orders[idx].status;
    const nextPay =
      body.paymentStatus === 'Lunas' || body.paymentStatus === 'Belum Bayar'
        ? body.paymentStatus
        : orders[idx].paymentStatus;
    const fallbackMethod = store.ALLOWED_METHODS.includes(orders[idx].method)
      ? orders[idx].method
      : 'Tunai';
    const method = store.ALLOWED_METHODS.includes(body.method) ? body.method : fallbackMethod;

    orders[idx] = {
      ...orders[idx],
      status: nextStatus,
      paymentStatus: nextPay,
      method,
    };
    store.writeOrders(orders);

    const transactions = store.readTransactions();
    const txIdx = transactions.findIndex((t) => t.orderId === id);
    if (txIdx !== -1) {
      transactions[txIdx] = {
        ...transactions[txIdx],
        orderStatus: nextStatus,
        paymentStatus: nextPay,
        method: body.method ? method : transactions[txIdx].method,
      };
    } else {
      transactions.unshift({
        id: store.generateNextTxId(transactions, orders[idx].date),
        orderId: orders[idx].id,
        date: orders[idx].date,
        time: orders[idx].time,
        customer: orders[idx].customer,
        cashier: session.name,
        total: orders[idx].total,
        method,
        orderStatus: nextStatus,
        paymentStatus: nextPay,
        note: orders[idx].note || '',
        items: orders[idx].items || [],
      });
    }
    store.writeTransactions(transactions);

    return NextResponse.json({ ok: true, order: orders[idx], transactions });
  } catch (err) {
    return NextResponse.json({ ok: false, message: err.message }, { status: 400 });
  }
}
