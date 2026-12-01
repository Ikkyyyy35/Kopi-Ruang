import { NextRequest, NextResponse } from 'next/server';
import {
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

export async function PUT(req: NextRequest, context: RouteContext) {
  const { errorResponse } = await requireKasir();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await readBodySafe(req);
    const transactions = readTransactions();
    const idx = transactions.findIndex((t) => t.id === id);
    if (idx === -1) {
      return NextResponse.json(
        { ok: false, message: 'Transaksi tidak ditemukan.' },
        { status: 404 }
      );
    }

    const nextOrderStatus: OrderStatus =
      body.orderStatus === 'Selesai' || body.orderStatus === 'Diproses'
        ? body.orderStatus
        : transactions[idx].orderStatus;
    const nextPay: PaymentStatus =
      body.paymentStatus === 'Lunas' || body.paymentStatus === 'Belum Bayar'
        ? body.paymentStatus
        : transactions[idx].paymentStatus;
    const method: PaymentMethod = isAllowedPaymentMethod(body.method)
      ? body.method
      : transactions[idx].method;

    transactions[idx] = {
      ...transactions[idx],
      orderStatus: nextOrderStatus,
      paymentStatus: nextPay,
      method,
    };
    writeTransactions(transactions);

    if (transactions[idx].orderId) {
      const orders = readOrders();
      const oIdx = orders.findIndex((o) => o.id === transactions[idx].orderId);
      if (oIdx !== -1) {
        orders[oIdx] = {
          ...orders[oIdx],
          status: nextOrderStatus,
          paymentStatus: nextPay,
        };
        writeOrders(orders);
      }
    }

    return NextResponse.json({ ok: true, transaction: transactions[idx] });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal memperbarui transaksi.') },
      { status: 400 }
    );
  }
}
