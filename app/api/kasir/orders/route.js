import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { readBodySafe, requireKasir } from '@/lib/auth';

export async function POST(req) {
  const { session, errorResponse } = await requireKasir();
  if (errorResponse) return errorResponse;

  try {
    const body = await readBodySafe(req);
    const customer = String(body.customer || '').trim() || 'Pelanggan Umum';
    const note = String(body.note || '').trim();
    const method = store.ALLOWED_METHODS.includes(body.method) ? body.method : 'Tunai';
    const paymentStatus = body.paymentStatus === 'Belum Bayar' ? 'Belum Bayar' : 'Lunas';
    const orderStatus =
      body.orderStatus === 'Selesai'
        ? 'Selesai'
        : paymentStatus === 'Lunas'
          ? 'Selesai'
          : 'Diproses';

    const processed = store.processOrderLineItems(
      body.items,
      'Pilih minimal 1 menu untuk membuat pesanan.'
    );
    if (processed.error) {
      return NextResponse.json(
        { ok: false, message: processed.error.message },
        { status: processed.error.status }
      );
    }

    const { lineItems, total, menus } = processed;
    const orders = store.readOrders();
    const transactions = store.readTransactions();
    const today = store.getTodayIso();
    const time = store.formatNowTime();
    const orderId = store.generateNextOrderId(orders, transactions);
    const txId = store.generateNextTxId(transactions, today);

    const newOrder = {
      id: orderId,
      date: today,
      time,
      customer,
      source: 'Kasir',
      method,
      note,
      status: orderStatus,
      paymentStatus,
      total,
      items: lineItems,
    };
    orders.unshift(newOrder);
    store.writeOrders(orders);

    const newTx = {
      id: txId,
      orderId,
      date: today,
      time,
      customer,
      cashier: session.name,
      total,
      method,
      orderStatus,
      paymentStatus,
      note,
      items: lineItems,
    };
    transactions.unshift(newTx);
    store.writeTransactions(transactions);

    return NextResponse.json(
      {
        ok: true,
        order: newOrder,
        transaction: newTx,
        menus,
        nextOrderId: store.generateNextOrderId(orders, transactions),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err.message || 'Gagal membuat pesanan.' },
      { status: 400 }
    );
  }
}
