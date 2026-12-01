import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { readBodySafe, requirePelanggan } from '@/lib/auth';

export async function POST(req) {
  const { session, errorResponse } = await requirePelanggan();
  if (errorResponse) return errorResponse;

  try {
    const body = await readBodySafe(req);
    const note = String(body.note || '').trim();
    if (body.method !== undefined && !store.ALLOWED_METHODS.includes(body.method)) {
      return NextResponse.json(
        { ok: false, message: 'Metode pembayaran tidak valid.' },
        { status: 400 }
      );
    }
    const method = store.ALLOWED_METHODS.includes(body.method) ? body.method : 'QRIS';

    const processed = store.processOrderLineItems(
      body.items,
      'Pilih minimal 1 menu untuk dikirim.'
    );
    if (processed.error) {
      return NextResponse.json(
        { ok: false, message: processed.error.message },
        { status: processed.error.status }
      );
    }

    const { lineItems, total, menus } = processed;
    const allOrders = store.readOrders();
    const transactions = store.readTransactions();
    const today = store.getTodayIso();
    const time = store.formatNowTime();
    const orderId = store.generateNextOrderId(allOrders, transactions);

    const users = store.readUsers();
    const userRecord = users.find((u) => u.id === session.id);
    const customerName = userRecord ? userRecord.name : session.name;

    const newOrder = {
      id: orderId,
      date: today,
      time,
      customerId: session.id,
      customer: customerName,
      source: 'Pelanggan',
      method,
      note,
      status: 'Menunggu',
      paymentStatus: 'Belum Bayar',
      total,
      items: lineItems,
    };
    allOrders.unshift(newOrder);
    store.writeOrders(allOrders);

    return NextResponse.json(
      {
        ok: true,
        order: newOrder,
        menus,
        nextOrderId: store.generateNextOrderId(allOrders, transactions),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err.message || 'Gagal mengirim pesanan.' },
      { status: 400 }
    );
  }
}
