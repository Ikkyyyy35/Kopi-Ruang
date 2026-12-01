import { NextRequest, NextResponse } from 'next/server';
import { readCategories, readMenus, writeCategories } from '@/lib/store';
import { readBodySafe, requireAdmin } from '@/lib/auth';
import { errorMessage } from '@/lib/format';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const categories = readCategories();
  const idx = categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, message: 'Kategori tidak ditemukan.' }, { status: 404 });
  }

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
    if (categories.some((c, i) => i !== idx && c.name.toLowerCase() === name.toLowerCase())) {
      return NextResponse.json(
        { ok: false, message: 'Nama kategori sudah digunakan.' },
        { status: 409 }
      );
    }

    categories[idx] = {
      ...categories[idx],
      name,
      description: description || categories[idx].description,
    };
    writeCategories(categories);
    return NextResponse.json({ ok: true, category: categories[idx] });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal memperbarui kategori.') },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const categories = readCategories();
  const idx = categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, message: 'Kategori tidak ditemukan.' }, { status: 404 });
  }

  const usedMenus = readMenus().filter((m) => m.categoryId === id);
  if (usedMenus.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        message: `Kategori masih dipakai oleh ${usedMenus.length} menu. Pindahkan atau hapus menu tersebut terlebih dahulu.`,
      },
      { status: 409 }
    );
  }

  categories.splice(idx, 1);
  writeCategories(categories);
  return NextResponse.json({ ok: true });
}
