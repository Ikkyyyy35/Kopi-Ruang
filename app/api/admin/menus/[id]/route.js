import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { readBodySafe, requireAdmin } from '@/lib/auth';

export async function PUT(req, context) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const menus = store.readMenus();
  const idx = menus.findIndex((m) => m.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, message: 'Menu tidak ditemukan.' }, { status: 404 });
  }

  try {
    const body = await readBodySafe(req);
    const name = String(body.name || '').trim();
    const categoryId = String(body.categoryId || '').trim();
    const price = Number(body.price);
    const stock = Number(body.stock);

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, message: 'Nama menu minimal 2 karakter.' },
        { status: 400 }
      );
    }
    if (!store.readCategories().some((c) => c.id === categoryId)) {
      return NextResponse.json({ ok: false, message: 'Kategori tidak valid.' }, { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
      return NextResponse.json(
        { ok: false, message: 'Harga dan stok tidak valid.' },
        { status: 400 }
      );
    }

    menus[idx] = {
      ...menus[idx],
      name,
      categoryId,
      price: Math.round(price),
      stock: Math.round(stock),
    };
    store.writeMenus(menus);
    return NextResponse.json({ ok: true, menu: menus[idx] });
  } catch (err) {
    return NextResponse.json({ ok: false, message: err.message }, { status: 400 });
  }
}

export async function DELETE(_req, context) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const menus = store.readMenus();
  const idx = menus.findIndex((m) => m.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, message: 'Menu tidak ditemukan.' }, { status: 404 });
  }

  menus.splice(idx, 1);
  store.writeMenus(menus);
  return NextResponse.json({ ok: true });
}
