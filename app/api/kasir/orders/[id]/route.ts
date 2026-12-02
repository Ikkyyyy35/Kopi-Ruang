import { NextRequest, NextResponse } from 'next/server';
import {
  generateNextTxId,
  isAllowedPaymentMethod,
  readOrders,
  readTransactions,
  writeOrders,
  writeTransactions,
} from '@/lib/store';
import { readBodySafe, requireKasir } from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '@/lib/types';

interface RouteContext {
  params: Promise<{ id: string }>;
}

const ALLOWED_ORDER_STATUSES: readonly OrderStatus[] = ['Diproses', 'Selesai'];

export async function PUT(req: NextRequest, context: RouteContext) {
  const { session, errorResponse } = await requireKasir();
  if (errorResponse || !session) return errorResponse!;

  try {
    const { id } = await context.params;
    const body = await readBodySafe(req);
    const orders = readOrders();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      return NextResponse.json(
        { ok: false, message: 'Pesanan tidak ditemukan.' },
        { status: 404 }
      );
    }

    const fallbackStatus: OrderStatus = orders[idx].status === 'Selesai' ? 'Selesai' : 'Diproses';
    const nextStatus: OrderStatus =
      typeof body.status === 'string' &&
      (ALLOWED_ORDER_STATUSES as readonly string[]).includes(body.status)
        ? (body.status as OrderStatus)
        : fallbackStatus;
    const nextPay: PaymentStatus =
      body.paymentStatus === 'Lunas' || body.paymentStatus === 'Belum Bayar'
        ? body.paymentStatus
        : orders[idx].paymentStatus;
    const fallbackMethod: PaymentMethod = isAllowedPaymentMethod(orders[idx].method)
      ? orders[idx].method
      : 'Tunai';
    const method: PaymentMethod = isAllowedPaymentMethod(body.method)
      ? body.method
      : fallbackMethod;

    orders[idx] = {
      ...orders[idx],
      status: nextStatus,
      paymentStatus: nextPay,
      method,
    };
    writeOrders(orders);

    const transactions = readTransactions();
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
        id: generateNextTxId(transactions, orders[idx].date),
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
    writeTransactions(transactions);

    return NextResponse.json({ ok: true, order: orders[idx], transactions });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal memperbarui pesanan.') },
      { status: 400 }
    );
  }
}
