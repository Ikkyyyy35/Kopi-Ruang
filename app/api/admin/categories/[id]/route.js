import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { readBodySafe, requireAdmin } from '@/lib/auth';

export async function PUT(req, context) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const categories = store.readCategories();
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
    store.writeCategories(categories);
    return NextResponse.json({ ok: true, category: categories[idx] });
  } catch (err) {
    return NextResponse.json({ ok: false, message: err.message }, { status: 400 });
  }
}

export async function DELETE(_req, context) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const categories = store.readCategories();
  const idx = categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, message: 'Kategori tidak ditemukan.' }, { status: 404 });
  }

  const usedMenus = store.readMenus().filter((m) => m.categoryId === id);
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
  store.writeCategories(categories);
  return NextResponse.json({ ok: true });
}
