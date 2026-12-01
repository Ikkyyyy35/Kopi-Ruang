'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '@/app/styles/kasir.css';
import AppShell, { type NavItem } from '@/components/AppShell';
import HelpWidget from '@/components/HelpWidget';
import {
  CartIcon,
  ChartIcon,
  DashboardIcon,
  DocumentIcon,
  MenuFallbackIllustration,
  ReceiptIcon,
  SearchIcon,
  TrashIcon,
} from '@/components/Icons';
import {
  apiFetch,
  errorMessage,
  formatDateTime,
  formatRupiah,
  getFirstName,
  getLocalTodayIso,
} from '@/lib/format';
import type {
  CartItem,
  Category,
  CustomerSummary,
  MenuItem,
  Order,
  PaymentMethod,
  PaymentStatus,
  PublicUser,
  Transaction,
} from '@/lib/types';

type KasirView = 'dashboard' | 'incoming' | 'pos' | 'transactions';

interface KasirOverviewResponse {
  ok: boolean;
  categories: Category[];
  menus: MenuItem[];
  orders: Order[];
  transactions: Transaction[];
  customers: CustomerSummary[];
  nextOrderId: string;
}

type KasirModalState =
  | { type: 'pay' }
  | { type: 'order'; order: Order }
  | { type: 'tx'; tx: Transaction }
  | null;

const PAYMENT_METHODS: readonly PaymentMethod[] = ['QRIS', 'Tunai', 'Transfer Bank'];

function getVisualThemeClass(categoryId: string): string {
  if (categoryId === 'cat_nonkopi') return 'menu-visual-nonkopi';
  if (categoryId === 'cat_makanan') return 'menu-visual-makanan';
  if (categoryId === 'cat_camilan') return 'menu-visual-cemilan';
  return 'menu-visual-coffee';
}

function TransactionRow({
  tx,
  withAction = false,
  onOpenDetail,
}: {
  tx: Transaction;
  withAction?: boolean;
  onOpenDetail?: (tx: Transaction) => void;
}) {
  const isDone = tx.orderStatus === 'Selesai';
  const isPaid = tx.paymentStatus === 'Lunas';

  return (
    <tr>
      <td className="cell-strong">{tx.id}</td>
      <td>{formatDateTime(tx.date, tx.time)}</td>
      <td className="cell-strong">{tx.customer}</td>
      <td>{tx.cashier}</td>
      <td className="cell-strong">{formatRupiah(tx.total)}</td>
      <td>{tx.method}</td>
      <td>
        <span className={`pill-badge ${isDone ? 'pill-green' : 'pill-amber'}`}>
          <i className="pill-dot" />
          {isDone ? 'Selesai' : tx.orderStatus}
        </span>
      </td>
      <td>
        <span className={`pill-badge ${isPaid ? 'pill-green' : 'pill-amber'}`}>
          <i className="pill-dot" />
          {isPaid ? 'Lunas' : tx.paymentStatus}
        </span>
      </td>
      {withAction && onOpenDetail && (
        <td>
          <button
            type="button"
            className="detail-link-btn"
            onClick={() => onOpenDetail(tx)}
          >
            Lihat Detail
          </button>
        </td>
      )}
    </tr>
  );
}

export default function KasirClient({ initialUser }: { initialUser: PublicUser }) {
  const [currentUser] = useState<PublicUser>(initialUser);
  const [activeView, setActiveView] = useState<KasirView>('dashboard');
  const [categories, setCategories] = useState<Category[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [nextOrderId, setNextOrderId] = useState('ORD-017');

  const [incomingStatusFilter, setIncomingStatusFilter] = useState('');
  const [posSearch, setPosSearch] = useState('');
  const [posCategoryId, setPosCategoryId] = useState('');
  const [posCustomer, setPosCustomer] = useState('');
  const [posNote, setPosNote] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);

  const [txSearch, setTxSearch] = useState('');
  const [txFilter, setTxFilter] = useState('');

  const [modal, setModal] = useState<KasirModalState>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('QRIS');
  const [cashReceived, setCashReceived] = useState<string>('0');
  const [submitting, setSubmitting] = useState(false);

  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2800);
  }

  const refreshOverview = useCallback(async () => {
    try {
      const overview = await apiFetch<KasirOverviewResponse>('/api/kasir/overview');
      setCategories(overview.categories || []);
      setMenus(overview.menus || []);
      setOrders(overview.orders || []);
      setTransactions(overview.transactions || []);
      setCustomers(overview.customers || []);
      setNextOrderId(overview.nextOrderId || 'ORD-017');
    } catch {
      // Redirect handled in apiFetch
    }
  }, []);

  useEffect(() => {
    refreshOverview();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [refreshOverview]);

  useEffect(() => {
    function handleVisibility() {
      if (!document.hidden) {
        refreshOverview();
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [refreshOverview]);

  function handleSelectView(view: KasirView) {
    setActiveView(view);
    if (view === 'dashboard' || view === 'incoming' || view === 'transactions') {
      refreshOverview();
    }
  }

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const dashStats = useMemo(() => {
    const today = getLocalTodayIso();
    const todayTx = transactions.filter((t) => t.date === today);
    const list = todayTx.length > 0 ? todayTx : transactions;
    const paid = list.filter((t) => t.paymentStatus === 'Lunas');
    const revenue = paid.reduce((sum, t) => sum + Number(t.total || 0), 0);

    return {
      totalCount: list.length,
      processingCount: list.filter((t) => t.orderStatus !== 'Selesai').length,
      unpaidCount: list.filter((t) => t.paymentStatus !== 'Lunas').length,
      revenue,
      paidCount: paid.length,
      recent: transactions.slice(0, 5),
    };
  }, [transactions]);

  const incomingStats = useMemo(() => {
    const pendingCount = orders.filter((o) => o.status === 'Menunggu').length;
    const processingCount = orders.filter((o) => o.status === 'Diproses').length;
    const filtered = orders.filter((o) => !incomingStatusFilter || o.status === incomingStatusFilter);
    return {
      pendingCount,
      processingCount,
      attentionCount: pendingCount + processingCount,
      filtered,
    };
  }, [orders, incomingStatusFilter]);

  const filteredMenus = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return menus.filter((m) => {
      const matchName = !q || m.name.toLowerCase().includes(q);
      const matchCat = !posCategoryId || m.categoryId === posCategoryId;
      return matchName && matchCat;
    });
  }, [menus, posSearch, posCategoryId]);

  const cartSummary = useMemo(() => {
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    return { totalQty, totalAmount };
  }, [cart]);

  const txStats = useMemo(() => {
    const today = getLocalTodayIso();
    const todayTx = transactions.filter((t) => t.date === today);
    const baseList = todayTx.length > 0 ? todayTx : transactions;
    const paidCount = baseList.filter((t) => t.paymentStatus === 'Lunas').length;
    const unpaidCount = baseList.filter((t) => t.paymentStatus !== 'Lunas').length;

    const q = txSearch.trim().toLowerCase();
    const filtered = transactions.filter((t) => {
      const matchQ =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.customer.toLowerCase().includes(q) ||
        t.cashier.toLowerCase().includes(q);
      const matchF = !txFilter || t.paymentStatus === txFilter || t.orderStatus === txFilter;
      return matchQ && matchF;
    });

    return { totalCount: baseList.length, paidCount, unpaidCount, filtered };
  }, [transactions, txSearch, txFilter]);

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

  function openPaymentModal() {
    if (cart.length === 0) {
      showToast('Pilih minimal 1 menu terlebih dahulu.');
      return;
    }
    setPayMethod('QRIS');
    setCashReceived(String(cartSummary.totalAmount));
    setModal({ type: 'pay' });
  }

  async function submitPosOrder(paymentStatus: PaymentStatus) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const customer = posCustomer.trim() || 'Pelanggan Umum';
      const note = posNote.trim();
      const data = await apiFetch<{
        ok: boolean;
        order: Order;
        transaction: Transaction;
        menus: MenuItem[];
        nextOrderId: string;
      }>('/api/kasir/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer,
          note,
          method: payMethod,
          paymentStatus,
          orderStatus: paymentStatus === 'Lunas' ? 'Selesai' : 'Diproses',
          items: cart.map((c) => ({ menuId: c.menuId, qty: c.qty })),
        }),
      });
      setMenus(data.menus || []);
      setOrders((prev) => [data.order, ...prev]);
      setTransactions((prev) => [data.transaction, ...prev]);
      setNextOrderId(data.nextOrderId || nextOrderId);
      setCart([]);
      setPosCustomer('');
      setPosNote('');
      setModal(null);
      showToast(`Pesanan ${data.order.id} (${paymentStatus}) berhasil disimpan.`);
    } catch (err) {
      showToast(errorMessage(err, 'Gagal menyimpan pesanan.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function updateIncomingOrder(
    orderId: string,
    payload: { status?: string; paymentStatus?: PaymentStatus },
    successMessage: string
  ) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: boolean; order: Order; transactions: Transaction[] }>(
        `/api/kasir/orders/${orderId}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setTransactions(res.transactions || []);
      setModal(null);
      showToast(successMessage);
    } catch (err) {
      showToast(errorMessage(err, 'Gagal memperbarui pesanan.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function markTxPaid(txId: string) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/kasir/transactions/${txId}`, {
        method: 'PUT',
        body: JSON.stringify({ paymentStatus: 'Lunas', orderStatus: 'Selesai' }),
      });
      await refreshOverview();
      setModal(null);
      showToast(`Transaksi ${txId} telah dilunasi.`);
    } catch (err) {
      showToast(errorMessage(err, 'Gagal memperbarui transaksi.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.assign('/');
  }

  const navItems: NavItem<KasirView>[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon className="nav-icon" /> },
    {
      id: 'incoming',
      label: 'Pesanan Masuk',
      icon: <ReceiptIcon className="nav-icon" />,
      badge: incomingStats.attentionCount,
    },
    { id: 'pos', label: 'Pemesanan', icon: <CartIcon className="nav-icon" /> },
    { id: 'transactions', label: 'Transaksi', icon: <DocumentIcon className="nav-icon" /> },
  ];

  const metaByView: Record<KasirView, { title: string; subtitle: string }> = {
    dashboard: {
      title: `Selamat datang, ${getFirstName(currentUser?.name, 'Kasir')}`,
      subtitle: 'Berikut ringkasan aktivitas kafe hari ini.',
    },
    incoming: {
      title: 'Pesanan Masuk',
      subtitle: 'Periksa dan perbarui status pesanan yang dikirim pelanggan.',
    },
    pos: {
      title: 'Buat Pesanan',
      subtitle: 'Pilih menu dan atur pesanan pelanggan.',
    },
    transactions: {
      title: 'Riwayat Transaksi',
      subtitle: 'Pantau pesanan dan pembayaran yang ditangani kasir.',
    },
  };

  const activeMeta = metaByView[activeView];
  const cashDiff = Number(cashReceived || 0) - cartSummary.totalAmount;

  return (
    <>
      <AppShell
        shellClass="admin-shell kasir-shell"
        sidebarLabel="Menu utama kasir"
        navItems={navItems}
        activeView={activeView}
        onSelectView={handleSelectView}
        user={currentUser}
        roleLabel={currentUser?.role || 'Kasir'}
        pageTitle={activeMeta.title}
        pageSubtitle={activeMeta.subtitle}
        onLogout={handleLogout}
        toastMessage={toast}
      >
        {activeView === 'dashboard' && (
          <section className="view-section">
            <div className="kasir-hero-card">
              <div className="kasir-hero-copy">
                <span className="kasir-hero-eyebrow">SIAP MELAYANI</span>
                <h2 className="kasir-hero-title">Buat pesanan baru</h2>
                <p className="kasir-hero-desc">Mulai catat pesanan pelanggan dengan cepat.</p>
              </div>
              <button
                type="button"
                className="btn-caramel"
                onClick={() => handleSelectView('pos')}
              >
                + Buat Pesanan
              </button>
            </div>

            <div className="stats-grid-3">
              <article className="stat-card">
                <div className="stat-icon stat-icon-amber"><CartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Pesanan Hari Ini</span>
                  <strong className="stat-value">{dashStats.totalCount}</strong>
                  <span className="stat-note">{dashStats.processingCount} masih diproses</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-blue"><DocumentIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Transaksi Hari Ini</span>
                  <strong className="stat-value">{dashStats.totalCount}</strong>
                  <span className="stat-note">{dashStats.unpaidCount} belum dibayar</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-green"><ChartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Pendapatan Hari Ini</span>
                  <strong className="stat-value">{formatRupiah(dashStats.revenue)}</strong>
                  <span className="stat-note">Dari {dashStats.paidCount} transaksi lunas</span>
                </div>
              </article>
            </div>

            <section className="panel-card">
              <div className="panel-card-header">
                <div>
                  <h2 className="card-title">Transaksi Terbaru</h2>
                  <p className="card-subtitle">Aktivitas transaksi hari ini</p>
                </div>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => handleSelectView('transactions')}
                >
                  Lihat Semua &rarr;
                </button>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No. Transaksi</th>
                      <th>Waktu</th>
                      <th>Pelanggan</th>
                      <th>Kasir</th>
                      <th>Total</th>
                      <th>Metode</th>
                      <th>Status Pesanan</th>
                      <th>Pembayaran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashStats.recent.length > 0 ? (
                      dashStats.recent.map((tx) => <TransactionRow key={tx.id} tx={tx} />)
                    ) : (
                      <tr>
                        <td colSpan={8} className="empty-row">Belum ada transaksi hari ini.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}

        {activeView === 'incoming' && (
          <section className="view-section">
            <div className="stats-grid-2">
              <article className="stat-card">
                <div className="stat-icon stat-icon-amber"><DocumentIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Perlu Diproses</span>
                  <strong className="stat-value">{incomingStats.pendingCount}</strong>
                  <span className="stat-note">Pesanan baru dari pelanggan</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-blue"><CartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Sedang Disiapkan</span>
                  <strong className="stat-value">{incomingStats.processingCount}</strong>
                  <span className="stat-note">Pesanan dalam pengerjaan</span>
                </div>
              </article>
            </div>

            <div className="toolbar-row">
              <select
                className="toolbar-select"
                aria-label="Filter status pesanan"
                value={incomingStatusFilter}
                onChange={(e) => setIncomingStatusFilter(e.target.value)}
              >
                <option value="">Semua</option>
                <option value="Menunggu">Menunggu</option>
                <option value="Diproses">Diproses</option>
                <option value="Selesai">Selesai</option>
              </select>
            </div>

            <section className="panel-card">
              <div className="panel-card-header">
                <div>
                  <h2 className="card-title">Daftar Pesanan Pelanggan</h2>
                  <p className="card-subtitle">
                    {incomingStats.filtered.length} pesanan ditampilkan
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No. Pesanan</th>
                      <th>Pelanggan</th>
                      <th>Waktu</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {incomingStats.filtered.length > 0 ? (
                      incomingStats.filtered.map((o) => {
                        let pillClass = 'pill-amber';
                        if (o.status === 'Selesai') pillClass = 'pill-green';
                        if (o.status === 'Menunggu') pillClass = 'pill-caramel';
                        return (
                          <tr key={o.id}>
                            <td className="cell-strong">{o.id}</td>
                            <td>{o.customer}</td>
                            <td>{formatDateTime(o.date, o.time)}</td>
                            <td className="cell-strong">{formatRupiah(o.total)}</td>
                            <td>
                              <span className={`pill-badge ${pillClass}`}>
                                <i className="pill-dot" />
                                {o.status}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="detail-link-btn"
                                onClick={() => setModal({ type: 'order', order: o })}
                              >
                                Lihat Detail
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="empty-row">Tidak ada pesanan ditemukan.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}

        {activeView === 'pos' && (
          <section className="view-section">
            <div className="pos-layout">
              <div className="pos-catalog">
                <div className="pos-filter-bar">
                  <div className="search-wrap pos-search-wrap">
                    <SearchIcon />
                    <input
                      type="text"
                      className="toolbar-input"
                      placeholder="Cari menu..."
                      value={posSearch}
                      onChange={(e) => setPosSearch(e.target.value)}
                    />
                  </div>
                  <div className="category-pills">
                    <button
                      type="button"
                      className={`cat-pill ${posCategoryId === '' ? 'active' : ''}`}
                      onClick={() => setPosCategoryId('')}
                    >
                      Semua
                    </button>
                    {categories.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`cat-pill ${posCategoryId === c.id ? 'active' : ''}`}
                        onClick={() => setPosCategoryId(c.id)}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pos-menu-grid">
                  {filteredMenus.length > 0 ? (
                    filteredMenus.map((m) => {
                      const soldOut = Number(m.stock) <= 0;
                      const themeClass = getVisualThemeClass(m.categoryId);
                      return (
                        <article
                          key={m.id}
                          className={`menu-card ${soldOut ? 'out-of-stock' : ''}`}
                        >
                          <div className={`menu-card-visual ${themeClass}`}>
                            {m.image ? (
                              <img
                                className="menu-card-img"
                                src={m.image}
                                alt={m.name}
                                loading="lazy"
                              />
                            ) : (
                              <MenuFallbackIllustration categoryId={m.categoryId} />
                            )}
                            {soldOut && <span className="habis-badge">HABIS</span>}
                          </div>
                          <span className="menu-card-cat">{catMap[m.categoryId] || 'Menu'}</span>
                          <h3 className="menu-card-name">{m.name}</h3>
                          <div className="menu-card-meta">
                            <span className="menu-card-price">{formatRupiah(m.price)}</span>
                            <span className="menu-card-stock">Stok: {Number(m.stock)}</span>
                          </div>
                          <button
                            type="button"
                            className="btn-add-item"
                            disabled={soldOut}
                            onClick={() => addToCart(m)}
                          >
                            {soldOut ? 'Stok Habis' : '+ Tambah'}
                          </button>
                        </article>
                      );
                    })
                  ) : (
                    <div className="cart-empty" style={{ gridColumn: '1 / -1' }}>
                      Menu tidak ditemukan.
                    </div>
                  )}
                </div>
              </div>

              <aside className="pos-cart-panel">
                <div className="pos-cart-header">
                  <div>
                    <h2 className="card-title">Pesanan Aktif</h2>
                    <p className="card-subtitle">{cartSummary.totalQty} item dipilih</p>
                  </div>
                  <span className="order-id-pill">#{nextOrderId}</span>
                </div>

                <div className="pos-customer-box">
                  <div className="pos-field">
                    <label htmlFor="pos-customer-input">Nama Pelanggan</label>
                    <input
                      type="text"
                      id="pos-customer-input"
                      list="registered-customers-list"
                      placeholder="Ketik atau pilih pelanggan..."
                      autoComplete="off"
                      value={posCustomer}
                      onChange={(e) => setPosCustomer(e.target.value)}
                    />
                    <datalist id="registered-customers-list">
                      {customers.map((c) => (
                        <option key={c.id} value={c.name}>
                          @{c.username}
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <div className="pos-field">
                    <label htmlFor="pos-note-input">Catatan / Meja (opsional)</label>
                    <input
                      type="text"
                      id="pos-note-input"
                      placeholder="Contoh: Meja 2, Less sugar"
                      value={posNote}
                      onChange={(e) => setPosNote(e.target.value)}
                    />
                  </div>
                </div>

                <div className="pos-cart-items">
                  {cart.length === 0 ? (
                    <div className="cart-empty">
                      Belum ada menu dipilih.
                      <br />
                      Klik <strong>+ Tambah</strong> di katalog untuk mulai.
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

                <div className="pos-cart-footer">
                  <div className="pos-summary-line">
                    <span>Subtotal</span>
                    <strong>{formatRupiah(cartSummary.totalAmount)}</strong>
                  </div>
                  <div className="pos-summary-line">
                    <span>Pajak</span>
                    <span>Termasuk</span>
                  </div>
                  <div className="pos-summary-total">
                    <span>Total Pembayaran</span>
                    <strong>{formatRupiah(cartSummary.totalAmount)}</strong>
                  </div>

                  <div className="pos-cart-actions">
                    <button
                      type="button"
                      className="btn-outline full-btn"
                      onClick={() => {
                        if (cart.length === 0 && !posCustomer && !posNote) return;
                        setCart([]);
                        setPosCustomer('');
                        setPosNote('');
                        showToast('Pesanan aktif dibatalkan.');
                      }}
                    >
                      Batalkan Pesanan
                    </button>
                    <button
                      type="button"
                      className="btn-espresso full-btn"
                      onClick={openPaymentModal}
                    >
                      Proses Pembayaran &rarr;
                    </button>
                  </div>
                </div>
              </aside>
            </div>
          </section>
        )}

        {activeView === 'transactions' && (
          <section className="view-section">
            <div className="stats-grid-2">
              <article className="stat-card">
                <div className="stat-icon stat-icon-coffee"><CartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Total Pesanan</span>
                  <strong className="stat-value">{txStats.totalCount}</strong>
                  <span className="stat-note">Hari ini</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-green"><DocumentIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Transaksi Lunas</span>
                  <strong className="stat-value">{txStats.paidCount}</strong>
                  <span className="stat-note">{txStats.unpaidCount} belum dibayar</span>
                </div>
              </article>
            </div>

            <div className="toolbar-row">
              <div className="toolbar-filters">
                <div className="search-wrap">
                  <SearchIcon />
                  <input
                    type="text"
                    className="toolbar-input"
                    placeholder="Cari nomor atau pelanggan..."
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                  />
                </div>
                <select
                  className="toolbar-select"
                  aria-label="Filter status transaksi"
                  value={txFilter}
                  onChange={(e) => setTxFilter(e.target.value)}
                >
                  <option value="">Semua</option>
                  <option value="Lunas">Lunas</option>
                  <option value="Belum Bayar">Belum Bayar</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Diproses">Diproses</option>
                </select>
              </div>
              <button
                type="button"
                className="btn-espresso"
                onClick={() => handleSelectView('pos')}
              >
                + Buat Pesanan
              </button>
            </div>

            <section className="panel-card">
              <div className="panel-card-header">
                <div>
                  <h2 className="card-title">Daftar Transaksi</h2>
                  <p className="card-subtitle">{txStats.filtered.length} transaksi ditemukan</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No. Transaksi</th>
                      <th>Waktu</th>
                      <th>Pelanggan</th>
                      <th>Kasir</th>
                      <th>Total</th>
                      <th>Metode</th>
                      <th>Status Pesanan</th>
                      <th>Pembayaran</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txStats.filtered.length > 0 ? (
                      txStats.filtered.map((tx) => (
                        <TransactionRow
                          key={tx.id}
                          tx={tx}
                          withAction
                          onOpenDetail={(selectedTx) =>
                            setModal({ type: 'tx', tx: selectedTx })
                          }
                        />
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="empty-row">Tidak ada transaksi ditemukan.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}
      </AppShell>

      {modal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div className="modal-card modal-card-wide">
            <div className="modal-header">
              <h3 className="modal-title">
                {modal.type === 'pay' && `Pembayaran #${nextOrderId}`}
                {modal.type === 'order' && `Detail Pesanan ${modal.order.id}`}
                {modal.type === 'tx' && `Detail Transaksi ${modal.tx.id}`}
              </h3>
              <button
                type="button"
                className="modal-close"
                aria-label="Tutup modal"
                onClick={() => setModal(null)}
              >
                &times;
              </button>
            </div>

            {modal.type === 'pay' && (
              <div>
                <div className="detail-list">
                  <div className="detail-row">
                    <span className="detail-label">Pelanggan</span>
                    <strong>{posCustomer.trim() || 'Pelanggan Umum'}</strong>
                  </div>
                  {posNote.trim() && (
                    <div className="detail-row">
                      <span className="detail-label">Catatan</span>
                      <span>{posNote.trim()}</span>
                    </div>
                  )}
                  <div className="detail-row">
                    <span className="detail-label">Total Pembayaran</span>
                    <strong style={{ fontSize: '1.05rem' }}>
                      {formatRupiah(cartSummary.totalAmount)}
                    </strong>
                  </div>
                </div>

                <div className="detail-items-box">
                  {cart.map((i) => (
                    <div key={i.menuId} className="detail-item-line">
                      <span>{i.name} &times; {i.qty}</span>
                      <strong>{formatRupiah(i.price * i.qty)}</strong>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitPosOrder('Lunas');
                  }}
                >
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '8px' }}>
                    Metode Pembayaran
                  </label>
                  <div className="payment-methods-grid">
                    {PAYMENT_METHODS.map((method) => (
                      <label key={method} className="pay-method-opt">
                        <input
                          type="radio"
                          name="method"
                          value={method}
                          checked={payMethod === method}
                          onChange={() => setPayMethod(method)}
                        />
                        <span className="pay-method-box">{method}</span>
                      </label>
                    ))}
                  </div>

                  {payMethod === 'Tunai' && (
                    <div className="modal-field" style={{ marginBottom: '14px' }}>
                      <label htmlFor="cash-received">Uang Diterima (Rp)</label>
                      <input
                        type="number"
                        id="cash-received"
                        min="0"
                        value={cashReceived}
                        onChange={(e) => setCashReceived(e.target.value)}
                      />
                      <span
                        style={{
                          fontSize: '0.78rem',
                          color: cashDiff >= 0 ? '#1c7c48' : '#b8323c',
                          fontWeight: 600,
                        }}
                      >
                        {cashDiff >= 0
                          ? `Kembalian: ${formatRupiah(cashDiff)}`
                          : `Kurang: ${formatRupiah(Math.abs(cashDiff))}`}
                      </span>
                    </div>
                  )}

                  <div className="detail-action-row">
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={submitting}
                      onClick={() => submitPosOrder('Belum Bayar')}
                    >
                      Simpan (Belum Bayar)
                    </button>
                    <button type="submit" className="btn-espresso" disabled={submitting}>
                      Konfirmasi Lunas
                    </button>
                  </div>
                </form>
              </div>
            )}

            {modal.type === 'order' && (
              <div>
                <div className="detail-list">
                  <div className="detail-row">
                    <span className="detail-label">Pelanggan</span>
                    <strong>{modal.order.customer}</strong>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Waktu</span>
                    <span>{formatDateTime(modal.order.date, modal.order.time)}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Status Pesanan</span>
                    <strong>{modal.order.status}</strong>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Metode Pembayaran</span>
                    <strong>{modal.order.method || 'Tunai'}</strong>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Pembayaran</span>
                    <strong>{modal.order.paymentStatus}</strong>
                  </div>
                  {modal.order.note && (
                    <div className="detail-row">
                      <span className="detail-label">Catatan</span>
                      <span>{modal.order.note}</span>
                    </div>
                  )}
                </div>

                <div className="detail-items-box">
                  {(modal.order.items || []).length > 0 ? (
                    modal.order.items.map((i, idx) => (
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
                    <strong>{formatRupiah(modal.order.total)}</strong>
                  </div>
                </div>

                <div className="detail-action-row">
                  {modal.order.status === 'Menunggu' && (
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={submitting}
                      onClick={() =>
                        updateIncomingOrder(
                          modal.order.id,
                          { status: 'Diproses' },
                          `Pesanan ${modal.order.id} sedang diproses.`
                        )
                      }
                    >
                      Proses Pesanan
                    </button>
                  )}
                  {modal.order.status !== 'Selesai' && (
                    <button
                      type="button"
                      className="btn-espresso"
                      disabled={submitting}
                      onClick={() =>
                        updateIncomingOrder(
                          modal.order.id,
                          { status: 'Selesai', paymentStatus: 'Lunas' },
                          `Pesanan ${modal.order.id} ditandai selesai & lunas.`
                        )
                      }
                    >
                      Tandai Selesai &amp; Lunas
                    </button>
                  )}
                </div>
              </div>
            )}

            {modal.type === 'tx' && (
              <div>
                <div className="detail-list">
                  <div className="detail-row">
                    <span className="detail-label">Pelanggan</span>
                    <strong>{modal.tx.customer}</strong>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Kasir</span>
                    <span>{modal.tx.cashier}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Waktu</span>
                    <span>{formatDateTime(modal.tx.date, modal.tx.time)}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Metode</span>
                    <span>{modal.tx.method}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Status</span>
                    <strong>{modal.tx.orderStatus} &bull; {modal.tx.paymentStatus}</strong>
                  </div>
                </div>

                <div className="detail-items-box">
                  {(modal.tx.items || []).length > 0 ? (
                    modal.tx.items.map((i, idx) => (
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
                    <strong>{formatRupiah(modal.tx.total)}</strong>
                  </div>
                </div>

                <div className="detail-action-row">
                  {modal.tx.paymentStatus !== 'Lunas' ? (
                    <button
                      type="button"
                      className="btn-espresso"
                      disabled={submitting}
                      onClick={() => markTxPaid(modal.tx.id)}
                    >
                      Tandai Lunas &amp; Selesai
                    </button>
                  ) : (
                    <button type="button" className="btn-outline" onClick={() => setModal(null)}>
                      Tutup
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <HelpWidget
        title="Bantuan Kasir"
        items={[
          { label: 'Pesanan Masuk:', text: ' Periksa pesanan pelanggan lalu ubah status menjadi Diproses atau Selesai.' },
          { label: 'Pemesanan:', text: ' Pilih menu, masukkan nama pelanggan, lalu klik Proses Pembayaran.' },
          { label: 'Transaksi:', text: ' Lihat detail struk atau lunasi pembayaran yang masih tertunda.' },
        ]}
      />
    </>
  );
}
