import { NextRequest, NextResponse } from 'next/server';
import {
  formatNowTime,
  generateNextOrderId,
  generateNextTxId,
  getTodayIso,
  isAllowedPaymentMethod,
  processOrderLineItems,
  readOrders,
  readTransactions,
  writeOrders,
  writeTransactions,
} from '@/lib/store';
import { readBodySafe, requireKasir } from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import type { Order, OrderStatus, PaymentMethod, PaymentStatus, Transaction } from '@/lib/types';

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireKasir();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await readBodySafe(req);
    const customer = String(body.customer || '').trim() || 'Pelanggan Umum';
    const note = String(body.note || '').trim();
    const method: PaymentMethod = isAllowedPaymentMethod(body.method) ? body.method : 'Tunai';
    const paymentStatus: PaymentStatus = body.paymentStatus === 'Belum Bayar' ? 'Belum Bayar' : 'Lunas';
    const orderStatus: OrderStatus =
      body.orderStatus === 'Selesai'
        ? 'Selesai'
        : paymentStatus === 'Lunas'
          ? 'Selesai'
          : 'Diproses';

    const processed = processOrderLineItems(
      body.items,
      'Pilih minimal 1 menu untuk membuat pesanan.'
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
    const orders = readOrders();
    const transactions = readTransactions();
    const today = getTodayIso();
    const time = formatNowTime();
    const orderId = generateNextOrderId(orders, transactions);
    const txId = generateNextTxId(transactions, today);

    const newOrder: Order = {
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
    writeOrders(orders);

    const newTx: Transaction = {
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
    writeTransactions(transactions);

    return NextResponse.json(
      {
        ok: true,
        order: newOrder,
        transaction: newTx,
        menus,
        nextOrderId: generateNextOrderId(orders, transactions),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal membuat pesanan.') },
      { status: 400 }
    );
  }
}
