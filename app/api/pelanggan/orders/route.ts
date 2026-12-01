import { NextRequest, NextResponse } from 'next/server';
import {
  formatNowTime,
  generateNextOrderId,
  getTodayIso,
  isAllowedPaymentMethod,
  processOrderLineItems,
  readOrders,
  readTransactions,
  readUsers,
  writeOrders,
} from '@/lib/store';
import { readBodySafe, requirePelanggan } from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import type { Order, PaymentMethod } from '@/lib/types';

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requirePelanggan();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await readBodySafe(req);
    const note = String(body.note || '').trim();
    if (body.method !== undefined && !isAllowedPaymentMethod(body.method)) {
      return NextResponse.json(
        { ok: false, message: 'Metode pembayaran tidak valid.' },
        { status: 400 }
      );
    }
    const method: PaymentMethod = isAllowedPaymentMethod(body.method) ? body.method : 'QRIS';

    const processed = processOrderLineItems(
      body.items,
      'Pilih minimal 1 menu untuk dikirim.'
    );
    if (processed.error) {
      return NextResponse.json(
        { ok: false, message: processed.error.message },
        { status: processed.error.status }
      );
    }

    const lineItems = processed.lineItems || [];
    const total = processed.total || 0;
    const menus = processed.menus || [];
    const allOrders = readOrders();
    const transactions = readTransactions();
    const today = getTodayIso();
    const time = formatNowTime();
    const orderId = generateNextOrderId(allOrders, transactions);

    const users = readUsers();
    const userRecord = users.find((u) => u.id === session.id);
    const customerName = userRecord ? userRecord.name : session.name;

    const newOrder: Order = {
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
    writeOrders(allOrders);

    return NextResponse.json(
      {
        ok: true,
        order: newOrder,
        menus,
        nextOrderId: generateNextOrderId(allOrders, transactions),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal mengirim pesanan.') },
      { status: 400 }
    );
  }
}
