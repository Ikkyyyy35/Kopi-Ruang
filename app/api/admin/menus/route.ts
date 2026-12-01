import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_IMAGE_BY_CAT, readCategories, readMenus, writeMenus } from '@/lib/store';
import { readBodySafe, requireAdmin } from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import type { MenuItem } from '@/lib/types';

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;
  return NextResponse.json({ ok: true, menus: readMenus() });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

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
    const categories = readCategories();
    if (!categories.some((c) => c.id === categoryId)) {
      return NextResponse.json(
        { ok: false, message: 'Kategori tidak valid.' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { ok: false, message: 'Harga harus berupa angka positif.' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(stock) || stock < 0) {
      return NextResponse.json(
        { ok: false, message: 'Stok harus 0 atau lebih.' },
        { status: 400 }
      );
    }

    const menus = readMenus();
    const newMenu: MenuItem = {
      id: `mnu_${crypto.randomBytes(4).toString('hex')}`,
      name,
      categoryId,
      price: Math.round(price),
      stock: Math.round(stock),
      image: DEFAULT_IMAGE_BY_CAT[categoryId] || '/images/menu/espresso.svg',
    };
    menus.unshift(newMenu);
    writeMenus(menus);
    return NextResponse.json({ ok: true, menu: newMenu }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal menambahkan menu.') },
      { status: 400 }
    );
  }
}
