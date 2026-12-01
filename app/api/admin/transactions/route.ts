import { NextRequest, NextResponse } from 'next/server';
import { readTransactions } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const start = searchParams.get('start') || '';
  const end = searchParams.get('end') || '';
  const query = (searchParams.get('q') || '').trim().toLowerCase();

  let list = readTransactions();
  if (start) list = list.filter((t) => t.date >= start);
  if (end) list = list.filter((t) => t.date <= end);
  if (query) {
    list = list.filter(
      (t) =>
        t.id.toLowerCase().includes(query) ||
        t.customer.toLowerCase().includes(query) ||
        t.cashier.toLowerCase().includes(query)
    );
  }
  return NextResponse.json({ ok: true, transactions: list });
}
