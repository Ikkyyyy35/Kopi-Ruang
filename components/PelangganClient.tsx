'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import '@/app/styles/pelanggan.css';
import AppShell, { type NavItem } from '@/components/AppShell';
import HelpWidget from '@/components/HelpWidget';
import {
  CartIcon,
  CupIcon,
  DashboardIcon,
  MenuFallbackIllustration,
  ReceiptIcon,
  SearchIcon,
  TrashIcon,
  UsersIcon,
} from '@/components/Icons';
import {
  apiFetch,
  errorMessage,
  formatDateTime,
  formatFullDate,
  formatRupiah,
  getFirstName,
  getInitials,
} from '@/lib/format';
import type {
  CartItem,
  Category,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PublicUser,
} from '@/lib/types';

type PelangganView = 'dashboard' | 'menu' | 'orders' | 'profile';

interface PelangganOverviewResponse {
  ok: boolean;
  user?: PublicUser;
  categories: Category[];
  menus: MenuItem[];
  orders: Order[];
  nextOrderId: string;
}

const PAYMENT_METHODS: readonly PaymentMethod[] = ['QRIS', 'Tunai', 'Transfer Bank'];

function getVisualThemeClass(categoryId: string): string {
  if (categoryId === 'cat_nonkopi') return 'menu-visual-nonkopi';
  if (categoryId === 'cat_makanan') return 'menu-visual-makanan';
  if (categoryId === 'cat_camilan') return 'menu-visual-cemilan';
  return '';
}

function getStatusBadgeClass(status: OrderStatus): string {
  if (status === 'Selesai') return 'completed';
  if (status === 'Dibatalkan') return 'cancelled';
  return '';
}

export default function PelangganClient({ initialUser }: { initialUser: PublicUser }) {
  const [currentUser, setCurrentUser] = useState<PublicUser>(initialUser);
  const [activeView, setActiveView] = useState<PelangganView>('dashboard');
  const [categories, setCategories] = useState<Category[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [nextOrderId, setNextOrderId] = useState('ORD-017');

  const [menuSearch, setMenuSearch] = useState('');
  const [selectedCatId, setSelectedCatId] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [orderNote, setOrderNote] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const [profileName, setProfileName] = useState(initialUser?.name || '');
  const [profilePhone, setProfilePhone] = useState(initialUser?.phone || '');
  const [profileEmail, setProfileEmail] = useState(initialUser?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2800);
  }

  const refreshOverview = useCallback(async (syncProfileInputs = false) => {
    try {
      const overview = await apiFetch<PelangganOverviewResponse>('/api/pelanggan/overview');
      const nextUser = overview.user;
      const nextMenus = overview.menus || [];
      if (nextUser) {
        setCurrentUser(nextUser);
        if (syncProfileInputs) {
          setProfileName(nextUser.name || '');
          setProfilePhone(nextUser.phone || '');
          setProfileEmail(nextUser.email || '');
        }
      }
      setCategories(overview.categories || []);
      setMenus(nextMenus);
      setOrders(overview.orders || []);
      setNextOrderId(overview.nextOrderId || 'ORD-017');
      setCart((prev) =>
        prev
          .map((item) => {
            const menu = nextMenus.find((m) => m.id === item.menuId);
            if (!menu || Number(menu.stock) <= 0) return null;
            return {
              ...item,
              name: menu.name,
              price: Number(menu.price),
              qty: Math.min(item.qty, Number(menu.stock)),
            };
          })
          .filter((item): item is CartItem => item !== null)
      );
    } catch {
      // Redirect handled in apiFetch
    }
  }, []);

  useEffect(() => {
    refreshOverview(true);
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [refreshOverview]);

  useEffect(() => {
    function handleVisibility() {
      if (!document.hidden && activeView !== 'profile') {
        refreshOverview(false);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [activeView, refreshOverview]);

  function handleSelectView(view: PelangganView) {
    setActiveView(view);
    if (view === 'dashboard' || view === 'menu' || view === 'orders') {
      refreshOverview(false);
    }
  }

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const availableMenusCount = useMemo(
    () => menus.filter((m) => Number(m.stock) > 0).length,
    [menus]
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Selesai' && o.status !== 'Dibatalkan'),
    [orders]
  );

  const latestActiveOrder = activeOrders[0] || null;

  const filteredMenus = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menus.filter((m) => {
      const matchName = !q || m.name.toLowerCase().includes(q);
      const matchCat = !selectedCatId || m.categoryId === selectedCatId;
      return matchName && matchCat;
    });
  }, [menus, menuSearch, selectedCatId]);

  const cartSummary = useMemo(() => {
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    return { totalQty, totalAmount };
  }, [cart]);

  function addToCart(menu: MenuItem) {
    if (!menu || Number(menu.stock) <= 0) return;
    const existing = cart.find((c) => c.menuId === menu.id);
    if (existing) {
      if (existing.qty >= Number(menu.stock)) {
        showToast(`Stok ${menu.name} tersisa ${menu.stock} porsi.`);
        return;
      }
      setCart((prev) =>
        prev.map((c) => (c.menuId === menu.id ? { ...c, qty: c.qty + 1 } : c))
      );
      return;
    }
    setCart((prev) => [
      ...prev,
      { menuId: menu.id, name: menu.name, price: Number(menu.price), qty: 1 },
    ]);
  }

  function updateCartQty(menuId: string, delta: number) {
    const item = cart.find((c) => c.menuId === menuId);
    if (!item) return;
    const menu = menus.find((m) => m.id === menuId);
    const nextQty = item.qty + delta;

    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.menuId !== menuId));
      return;
    }
    if (menu && nextQty > Number(menu.stock)) {
      showToast(`Maksimal stok ${menu.name} adalah ${menu.stock} porsi.`);
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.menuId === menuId ? { ...c, qty: nextQty } : c))
    );
  }

  async function handleSubmitOrder() {
    if (cart.length === 0 || submittingOrder) return;
    setSubmittingOrder(true);

    try {
      const data = await apiFetch<{
        ok: boolean;
        order: Order;
        menus: MenuItem[];
        nextOrderId: string;
      }>('/api/pelanggan/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((item) => ({ menuId: item.menuId, qty: item.qty })),
          note: orderNote.trim(),
          method: paymentMethod,
        }),
      });

      setMenus(data.menus || menus);
      if (data.order) {
        setOrders((prev) => [data.order, ...prev]);
      }
      setNextOrderId(data.nextOrderId || nextOrderId);
      setCart([]);
      setOrderNote('');
      setPaymentMethod('QRIS');
      showToast(`Pesanan ${data.order?.id || ''} berhasil dikirim!`);
      setActiveView('orders');
    } catch (err) {
      showToast(errorMessage(err, 'Gagal mengirim pesanan.'));
      await refreshOverview(false);
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = profileName.trim();
    const phone = profilePhone.trim();
    const email = profileEmail.trim();

    if (name.length < 2) {
      showToast('Nama lengkap minimal 2 karakter.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await apiFetch<{ ok: boolean; message?: string; user?: PublicUser }>(
        '/api/pelanggan/profile',
        {
          method: 'PUT',
          body: JSON.stringify({ name, phone, email }),
        }
      );
      if (res.user) {
        setCurrentUser(res.user);
        setProfileName(res.user.name || '');
        setProfilePhone(res.user.phone || '');
        setProfileEmail(res.user.email || '');
      }
      showToast(res.message || 'Profil berhasil diperbarui.');
    } catch (err) {
      showToast(errorMessage(err, 'Gagal memperbarui profil.'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.assign('/');
  }

  const navItems: NavItem<PelangganView>[] = [
    { id: 'dashboard', label: 'Beranda', icon: <DashboardIcon className="nav-icon" /> },
    { id: 'menu', label: 'Daftar Menu', icon: <CupIcon className="nav-icon" /> },
    { id: 'orders', label: 'Pesanan Saya', icon: <ReceiptIcon className="nav-icon" /> },
    { id: 'profile', label: 'Profil', icon: <UsersIcon className="nav-icon" /> },
  ];

  const metaByView: Record<PelangganView, { title: string; subtitle: string }> = {
    dashboard: {
      title: `Selamat datang, ${getFirstName(currentUser?.name, 'Pelanggan')}`,
      subtitle: 'Temukan menu favorit dan pantau pesanan Anda.',
    },
    menu: {
      title: 'Menu Kafe',
      subtitle: 'Pilih makanan dan minuman yang ingin Anda pesan.',
    },
    orders: {
      title: 'Pesanan Saya',
      subtitle: 'Lihat riwayat dan perkembangan pesanan yang telah Anda buat.',
    },
    profile: {
      title: 'Profil Saya',
      subtitle: 'Kelola informasi akun pelanggan Anda.',
    },
  };

  const activeMeta = metaByView[activeView];
  const initials = getInitials(currentUser?.name, 'KR');

  return (
    <>
      <AppShell
        shellClass="admin-shell customer-shell"
        sidebarLabel="Menu utama pelanggan"
        navItems={navItems}
        activeView={activeView}
        onSelectView={handleSelectView}
        user={currentUser}
        roleLabel="Pelanggan"
        pageTitle={activeMeta.title}
        pageSubtitle={activeMeta.subtitle}
        onLogout={handleLogout}
        contentClassName="content-area customer-content"
        toastMessage={toast}
      >
        {activeView === 'dashboard' && (
          <section className="view-section">
            <div className="customer-hero">
              <div className="customer-hero-copy">
                <span className="customer-hero-eyebrow">PESAN LEBIH MUDAH</span>
                <h2>Waktunya menikmati menu favorit Anda.</h2>
                <p>
                  Pilih makanan dan minuman, kirim pesanan, lalu pantau prosesnya langsung dari sini.
                </p>
                <button
                  type="button"
                  className="btn-caramel"
                  onClick={() => handleSelectView('menu')}
                >
                  <CartIcon />
                  Lihat Daftar Menu
                </button>
              </div>
              <div className="hero-coffee-mark" aria-hidden="true">
                <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 37h55v27a20 20 0 0 1-20 20H38a20 20 0 0 1-20-20Z" />
                  <path d="M73 44h5a13 13 0 0 1 0 26h-8M28 22h35" />
                </svg>
              </div>
            </div>

            <div className="stats-grid-2 customer-stats">
              <article className="stat-card">
                <div className="stat-icon stat-icon-coffee"><CupIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Menu tersedia</span>
                  <strong className="stat-value">{availableMenusCount} pilihan</strong>
                  <button
                    type="button"
                    className="customer-stat-link"
                    onClick={() => handleSelectView('menu')}
                  >
                    Jelajahi menu &rarr;
                  </button>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-green"><ReceiptIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Pesanan aktif</span>
                  <strong className="stat-value">
                    {latestActiveOrder ? latestActiveOrder.id : 'Belum ada'}
                  </strong>
                  <button
                    type="button"
                    className="customer-stat-link"
                    onClick={() => handleSelectView('orders')}
                  >
                    Lihat status &rarr;
                  </button>
                </div>
              </article>
            </div>

            {latestActiveOrder ? (
              <section className="panel-card dashboard-order">
                <div className="panel-card-header">
                  <div>
                    <h2 className="card-title">Pesanan Sedang Berjalan</h2>
                    <p className="card-subtitle">Pantau perkembangan pesanan terbaru Anda</p>
                  </div>
                  <span className={`status-badge ${getStatusBadgeClass(latestActiveOrder.status)}`}>
                    <i className="pill-dot" />
                    {latestActiveOrder.status}
                  </span>
                </div>
                <div className="dashboard-order-details">
                  <div>
                    <span>Nomor pesanan</span>
                    <strong>{latestActiveOrder.id}</strong>
                  </div>
                  <div>
                    <span>Waktu pemesanan</span>
                    <strong>{formatDateTime(latestActiveOrder.date, latestActiveOrder.time)}</strong>
                  </div>
                  <div>
                    <span>Total</span>
                    <strong>{formatRupiah(latestActiveOrder.total)}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setDetailOrder(latestActiveOrder)}
                  >
                    Lihat Rincian
                  </button>
                </div>
              </section>
            ) : (
              <div className="empty-state dashboard-empty">
                Belum ada pesanan aktif. Pilih menu favorit Anda untuk memulai.
              </div>
            )}
          </section>
        )}

        {activeView === 'menu' && (
          <section className="view-section menu-view">
            <div className="menu-layout">
              <div className="menu-catalog">
                <div className="menu-toolbar">
                  <label className="search-wrap full menu-search">
                    <SearchIcon />
                    <input
                      className="toolbar-input"
                      type="search"
                      placeholder="Cari menu..."
                      autoComplete="off"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                    />
                  </label>
                  <div className="category-pills" aria-label="Filter kategori">
                    <button
                      type="button"
                      className={`cat-pill ${selectedCatId === '' ? 'active' : ''}`}
                      onClick={() => setSelectedCatId('')}
                    >
                      Semua
                    </button>
                    {categories.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`cat-pill ${selectedCatId === c.id ? 'active' : ''}`}
                        onClick={() => setSelectedCatId(c.id)}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="customer-menu-grid">
                  {filteredMenus.length > 0 ? (
                    filteredMenus.map((m) => {
                      const soldOut = Number(m.stock) <= 0;
                      const themeClass = getVisualThemeClass(m.categoryId);
                      return (
                        <article
                          key={m.id}
                          className={`customer-menu-card ${soldOut ? 'out-of-stock' : ''}`}
                        >
                          <div className={`customer-menu-visual ${themeClass}`}>
                            {m.image ? (
                              <img
                                className="customer-menu-img"
                                src={m.image}
                                alt={m.name}
                                loading="lazy"
                              />
                            ) : (
                              <MenuFallbackIllustration categoryId={m.categoryId} />
                            )}
                            {soldOut && <span className="sold-out-badge">HABIS</span>}
                          </div>
                          <div className="customer-menu-body">
                            <span className="customer-menu-cat">
                              {catMap[m.categoryId] || 'Menu'}
                            </span>
                            <h3 className="customer-menu-name">{m.name}</h3>
                            <div className="customer-menu-price">{formatRupiah(m.price)}</div>
                            <button
                              type="button"
                              className="btn-add-item"
                              disabled={soldOut}
                              onClick={() => addToCart(m)}
                            >
                              + Tambah
                            </button>
                          </div>
                        </article>
                      );
                    })
                  ) : (
                    <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
                      Menu tidak ditemukan.
                    </div>
                  )}
                </div>
              </div>

              <aside className="customer-cart" aria-label="Pesanan aktif">
                <div className="customer-cart-header">
                  <div>
                    <h2>Pesanan Aktif</h2>
                    <p>{cartSummary.totalQty} item dipilih</p>
                  </div>
                  <span className="order-id-pill">#{nextOrderId}</span>
                </div>

                <div className="customer-cart-items">
                  {cart.length === 0 ? (
                    <div className="cart-empty">
                      Belum ada menu dipilih.
                      <br />
                      Klik <strong>+ Tambah</strong> pada menu di sebelah kiri.
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div key={item.menuId} className="cart-item-row">
                        <div className="cart-item-top">
                          <div>
                            <div className="cart-item-name">{item.name}</div>
                            <div className="cart-item-unit">{formatRupiah(item.price)}</div>
                          </div>
                          <div className="qty-controls">
                            <button
                              type="button"
                              className="qty-btn"
                              aria-label="Kurangi"
                              onClick={() => updateCartQty(item.menuId, -1)}
                            >
                              -
                            </button>
                            <span className="qty-val">{item.qty}</span>
                            <button
                              type="button"
                              className="qty-btn"
                              aria-label="Tambah"
                              onClick={() => updateCartQty(item.menuId, 1)}
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <div className="cart-item-bottom">
                          <span className="cart-item-subtotal">
                            {formatRupiah(item.price * item.qty)}
                          </span>
                          <button
                            type="button"
                            className="cart-remove-btn"
                            title="Hapus item"
                            aria-label={`Hapus ${item.name}`}
                            onClick={() =>
                              setCart((prev) => prev.filter((c) => c.menuId !== item.menuId))
                            }
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="customer-cart-footer">
                  <div className="pos-summary-line">
                    <span>Subtotal</span>
                    <strong>{formatRupiah(cartSummary.totalAmount)}</strong>
                  </div>
                  <div className="pos-summary-line">
                    <span>Pajak</span>
                    <strong>Termasuk</strong>
                  </div>
                  <div className="pos-summary-total">
                    <span>Total Pembayaran</span>
                    <strong>{formatRupiah(cartSummary.totalAmount)}</strong>
                  </div>

                  <div className="cart-payment-field">
                    <span className="cart-note-field">Metode pembayaran</span>
                    <div className="payment-methods-grid" role="radiogroup" aria-label="Metode pembayaran">
                      {PAYMENT_METHODS.map((method) => (
                        <label key={method} className="pay-method-opt">
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={method}
                            checked={paymentMethod === method}
                            onChange={() => setPaymentMethod(method)}
                          />
                          <span className="pay-method-box">{method}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <label className="cart-note-field" htmlFor="order-note">
                    Catatan pesanan <span>(opsional)</span>
                  </label>
                  <textarea
                    id="order-note"
                    className="order-note-input"
                    rows={2}
                    maxLength={250}
                    placeholder="Contoh: less ice, tanpa gula"
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                  />

                  <div className="customer-cart-actions">
                    <button
                      type="button"
                      className="btn-outline full-btn"
                      onClick={() => {
                        if (cart.length === 0 && !orderNote.trim()) return;
                        setCart([]);
                        setOrderNote('');
                        setPaymentMethod('QRIS');
                        showToast('Pesanan dibatalkan.');
                      }}
                    >
                      Batalkan Pesanan
                    </button>
                    <button
                      type="button"
                      className="btn-espresso full-btn"
                      disabled={cart.length === 0 || submittingOrder}
                      onClick={handleSubmitOrder}
                    >
                      {submittingOrder ? 'Mengirim...' : 'Kirim Pesanan \u2192'}
                    </button>
                  </div>
                </div>
              </aside>
            </div>
          </section>
        )}

        {activeView === 'orders' && (
          <section className="view-section">
            <div className="stats-grid-2 customer-stats">
              <article className="stat-card">
                <div className="stat-icon stat-icon-coffee"><ReceiptIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Total Pesanan</span>
                  <strong className="stat-value">{orders.length}</strong>
                  <span className="stat-note">Seluruh riwayat pesanan</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-amber"><CartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Pesanan Aktif</span>
                  <strong className="stat-value">{activeOrders.length}</strong>
                  <span className="stat-note">Sedang disiapkan oleh kafe</span>
                </div>
              </article>
            </div>

            {orders.length > 0 ? (
              <div className="customer-orders-list">
                {orders.map((order) => {
                  const items = order.items || [];
                  const totalItems = items.reduce((sum, i) => sum + Number(i.qty || 0), 0);
                  return (
                    <article key={order.id} className="customer-order-card">
                      <div className="customer-order-top">
                        <div>
                          <div className="customer-order-id">{order.id}</div>
                          <div className="customer-order-date">
                            {formatDateTime(order.date, order.time)}
                          </div>
                        </div>
                        <span className={`status-badge ${getStatusBadgeClass(order.status)}`}>
                          <i className="pill-dot" />
                          {order.status}
                        </span>
                      </div>
                      <div className="order-items-summary">
                        {items.length > 0
                          ? items.map((i) => `${i.qty}\u00D7 ${i.name}`).join(' \u00B7 ')
                          : '-'}
                      </div>
                      <div className="customer-order-bottom">
                        <div className="customer-order-total">
                          <small>
                            {totalItems} item
                            {order.method ? ` \u00B7 ${order.method}` : ''}
                          </small>
                          <strong>{formatRupiah(order.total)}</strong>
                        </div>
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() => setDetailOrder(order)}
                        >
                          Lihat Detail
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                Belum ada riwayat pesanan.{' '}
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => handleSelectView('menu')}
                >
                  Lihat daftar menu
                </button>
              </div>
            )}
          </section>
        )}

        {activeView === 'profile' && (
          <section className="view-section">
            <form className="profile-card" onSubmit={handleSaveProfile}>
              <div className="profile-card-banner">
                <div className="profile-large-avatar">{initials}</div>
                <div>
                  <h2>{currentUser?.name || 'Pelanggan'}</h2>
                  <p>Pelanggan Kopi Ruang</p>
                </div>
              </div>
              <div className="profile-form-body">
                <div className="profile-fields">
                  <label className="profile-field">
                    <span>Nama lengkap</span>
                    <input
                      type="text"
                      minLength={2}
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                    />
                  </label>
                  <label className="profile-field">
                    <span>Username</span>
                    <input
                      type="text"
                      readOnly
                      value={currentUser?.username || ''}
                    />
                  </label>
                  <label className="profile-field">
                    <span>Nomor telepon</span>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                    />
                  </label>
                  <label className="profile-field">
                    <span>Email</span>
                    <input
                      type="email"
                      value={profileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                    />
                  </label>
                </div>
                <div className="registered-date">
                  <span>Terdaftar sejak</span>
                  <strong>{formatFullDate(currentUser?.createdAt)}</strong>
                </div>
                <div className="profile-actions">
                  <button
                    type="submit"
                    className="btn-espresso"
                    disabled={savingProfile}
                  >
                    {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}
      </AppShell>

      {detailOrder && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailOrder(null);
          }}
        >
          <div className="modal-card modal-card-wide">
            <div className="modal-header">
              <h2 className="modal-title">Detail Pesanan {detailOrder.id}</h2>
              <button
                type="button"
                className="modal-close"
                aria-label="Tutup"
                onClick={() => setDetailOrder(null)}
              >
                &times;
              </button>
            </div>
            <div>
              <div className="detail-list">
                <div className="detail-row">
                  <span className="detail-label">Nomor Pesanan</span>
                  <strong>{detailOrder.id}</strong>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Waktu Pemesanan</span>
                  <span>{formatDateTime(detailOrder.date, detailOrder.time)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Status Pesanan</span>
                  <strong>{detailOrder.status}</strong>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Metode Pembayaran</span>
                  <strong>{detailOrder.method || '-'}</strong>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Pembayaran</span>
                  <strong>{detailOrder.paymentStatus || 'Belum Bayar'}</strong>
                </div>
                {detailOrder.note && (
                  <div className="detail-row">
                    <span className="detail-label">Catatan</span>
                    <span>{detailOrder.note}</span>
                  </div>
                )}
              </div>

              <div className="detail-items-box">
                {(detailOrder.items || []).length > 0 ? (
                  detailOrder.items.map((i, idx) => (
                    <div key={`${i.menuId || i.name}-${idx}`} className="detail-item-line">
                      <span>{i.name} &times; {i.qty}</span>
                      <strong>{formatRupiah(i.price * i.qty)}</strong>
                    </div>
                  ))
                ) : (
                  <span style={{ color: '#7b726b' }}>Tidak ada rincian item.</span>
                )}
                <div
                  className="detail-item-line"
                  style={{ borderTop: '1px dashed #ddd5c8', paddingTop: '8px', marginTop: '4px' }}
                >
                  <strong>Total</strong>
                  <strong>{formatRupiah(detailOrder.total)}</strong>
                </div>
              </div>

              <div className="detail-action-row">
                <button type="button" className="btn-outline" onClick={() => setDetailOrder(null)}>
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <HelpWidget
        title="Bantuan Pelanggan"
        items={[
          { prefix: 'Tambahkan menu ke keranjang lalu pilih ', label: 'Kirim Pesanan', text: '.' },
          { prefix: 'Lihat status pesanan Anda melalui menu ', label: 'Pesanan Saya', text: '.' },
        ]}
      />
    </>
  );
}
