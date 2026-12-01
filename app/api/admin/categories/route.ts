import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { readCategories, writeCategories } from '@/lib/store';
import { readBodySafe, requireAdmin } from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import type { Category } from '@/lib/types';

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;
  return NextResponse.json({ ok: true, categories: readCategories() });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await readBodySafe(req);
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, message: 'Nama kategori minimal 2 karakter.' },
        { status: 400 }
      );
    }

    const categories = readCategories();
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      return NextResponse.json(
        { ok: false, message: 'Nama kategori sudah ada.' },
        { status: 409 }
      );
    }

    const newCat: Category = {
      id: `cat_${crypto.randomBytes(4).toString('hex')}`,
      name,
      description: description || 'Kategori menu Kopi Ruang.',
    };
    categories.push(newCat);
    writeCategories(categories);
    return NextResponse.json({ ok: true, category: newCat }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal menambahkan kategori.') },
      { status: 400 }
    );
  }
}
