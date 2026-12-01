'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import AppShell, { type NavItem } from '@/components/AppShell';
import HelpWidget from '@/components/HelpWidget';
import {
  CartIcon,
  ChartIcon,
  CupIcon,
  DashboardIcon,
  DeleteIcon,
  DocumentIcon,
  EditIcon,
  SearchIcon,
  TagIcon,
  UsersIcon,
} from '@/components/Icons';
import {
  apiFetch,
  errorMessage,
  formatDateTime,
  formatRupiah,
  getFirstName,
  getLocalTodayIso,
} from '@/lib/format';
import type { Category, MenuItem, PublicUser, Transaction, UserRole } from '@/lib/types';

type AdminView = 'dashboard' | 'menus' | 'categories' | 'users' | 'reports';

interface AdminOverviewResponse {
  ok: boolean;
  menus: MenuItem[];
  categories: Category[];
  users: PublicUser[];
  transactions: Transaction[];
}

type AdminModalState =
  | { type: 'menu'; existing: MenuItem | null }
  | { type: 'category'; existing: Category | null }
  | { type: 'user'; existing: PublicUser | null }
  | { type: 'delete'; label: string; onConfirm: () => Promise<void> }
  | null;

interface AdminFormState {
  name?: string;
  categoryId?: string;
  price?: string;
  stock?: string;
  description?: string;
  username?: string;
  role?: UserRole;
  active?: string;
  password?: string;
}

function TransactionRow({ tx }: { tx: Transaction }) {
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
    </tr>
  );
}

export default function AdminClient({ initialUser }: { initialUser: PublicUser }) {
  const [currentUser] = useState<PublicUser>(initialUser);
  const [activeView, setActiveView] = useState<AdminView>('dashboard');
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [menuSearch, setMenuSearch] = useState('');
  const [menuCatFilter, setMenuCatFilter] = useState('');
  const [reportStart, setReportStart] = useState('');
  const [reportEnd, setReportEnd] = useState('');
  const [reportSearch, setReportSearch] = useState('');

  const [modal, setModal] = useState<AdminModalState>(null);
  const [modalError, setModalError] = useState('');
  const [formState, setFormState] = useState<AdminFormState>({});
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2800);
  }

  useEffect(() => {
    let active = true;
    apiFetch<AdminOverviewResponse>('/api/admin/overview')
      .then((overview) => {
        if (!active) return;
        setMenus(overview.menus || []);
        setCategories(overview.categories || []);
        setUsers(overview.users || []);
        setTransactions(overview.transactions || []);
      })
      .catch(() => {
        // Redirect handled in apiFetch
      });

    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const dashboardStats = useMemo(() => {
    const today = getLocalTodayIso();
    const todayTx = transactions.filter((t) => t.date === today);
    const txToCount = todayTx.length > 0 ? todayTx : transactions;
    const paidTx = txToCount.filter((t) => t.paymentStatus === 'Lunas');
    const revenue = paidTx.reduce((sum, t) => sum + Number(t.total || 0), 0);

    return {
      totalMenus: menus.length,
      availableMenus: menus.filter((m) => Number(m.stock) > 0).length,
      ordersToday: txToCount.length,
      processingToday: txToCount.filter((t) => t.orderStatus !== 'Selesai').length,
      unpaidToday: txToCount.filter((t) => t.paymentStatus !== 'Lunas').length,
      revenue,
      paidCount: paidTx.length,
      recent: transactions.slice(0, 5),
    };
  }, [menus, transactions]);

  const filteredMenus = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menus.filter((m) => {
      const matchName = !q || m.name.toLowerCase().includes(q);
      const matchCat = !menuCatFilter || m.categoryId === menuCatFilter;
      return matchName && matchCat;
    });
  }, [menus, menuSearch, menuCatFilter]);

  const filteredTransactions = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (reportStart && t.date < reportStart) return false;
      if (reportEnd && t.date > reportEnd) return false;
      if (
        q &&
        !t.id.toLowerCase().includes(q) &&
        !t.customer.toLowerCase().includes(q) &&
        !t.cashier.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, reportStart, reportEnd, reportSearch]);

  const reportStats = useMemo(() => {
    const totalRev = filteredTransactions.reduce((sum, t) => sum + Number(t.total || 0), 0);
    const avg = filteredTransactions.length > 0 ? Math.round(totalRev / filteredTransactions.length) : 0;
    return { totalRev, avg };
  }, [filteredTransactions]);

  function openMenuModal(existing: MenuItem | null = null) {
    setModalError('');
    setFormState({
      name: existing?.name || '',
      categoryId: existing?.categoryId || categories[0]?.id || '',
      price: existing ? String(existing.price) : '',
      stock: existing ? String(existing.stock) : '10',
    });
    setModal({ type: 'menu', existing });
  }

  function openCategoryModal(existing: Category | null = null) {
    setModalError('');
    setFormState({
      name: existing?.name || '',
      description: existing?.description || '',
    });
    setModal({ type: 'category', existing });
  }

  function openUserModal(existing: PublicUser | null = null) {
    setModalError('');
    setFormState({
      name: existing?.name || '',
      username: existing?.username || '',
      role: existing?.role || 'Pelanggan',
      active: existing ? String(existing.active !== false) : 'true',
      password: '',
    });
    setModal({ type: 'user', existing });
  }

  function openDeleteModal(label: string, onConfirm: () => Promise<void>) {
    setModalError('');
    setModal({ type: 'delete', label, onConfirm });
  }

  async function handleModalSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modal || modalSubmitting) return;
    setModalError('');
    setModalSubmitting(true);

    try {
      if (modal.type === 'menu') {
        const payload = {
          name: formState.name,
          categoryId: formState.categoryId,
          price: Number(formState.price),
          stock: Number(formState.stock),
        };
        if (modal.existing) {
          const existingId = modal.existing.id;
          const data = await apiFetch<{ ok: boolean; menu: MenuItem }>(
            `/api/admin/menus/${existingId}`,
            { method: 'PUT', body: JSON.stringify(payload) }
          );
          setMenus((prev) => prev.map((m) => (m.id === existingId ? data.menu : m)));
          showToast('Menu berhasil diperbarui.');
        } else {
          const data = await apiFetch<{ ok: boolean; menu: MenuItem }>('/api/admin/menus', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          setMenus((prev) => [data.menu, ...prev]);
          showToast('Menu baru berhasil ditambahkan.');
        }
      } else if (modal.type === 'category') {
        const payload = {
          name: formState.name,
          description: formState.description,
        };
        if (modal.existing) {
          const existingId = modal.existing.id;
          const data = await apiFetch<{ ok: boolean; category: Category }>(
            `/api/admin/categories/${existingId}`,
            { method: 'PUT', body: JSON.stringify(payload) }
          );
          setCategories((prev) => prev.map((c) => (c.id === existingId ? data.category : c)));
          showToast('Kategori berhasil diperbarui.');
        } else {
          const data = await apiFetch<{ ok: boolean; category: Category }>(
            '/api/admin/categories',
            { method: 'POST', body: JSON.stringify(payload) }
          );
          setCategories((prev) => [...prev, data.category]);
          showToast('Kategori berhasil ditambahkan.');
        }
      } else if (modal.type === 'user') {
        const payload: Record<string, unknown> = {
          name: formState.name,
          role: formState.role,
          active: formState.active === 'true',
          password: formState.password,
        };
        if (modal.existing) {
          const existingId = modal.existing.id;
          const data = await apiFetch<{ ok: boolean; user: PublicUser }>(
            `/api/admin/users/${existingId}`,
            { method: 'PUT', body: JSON.stringify(payload) }
          );
          setUsers((prev) => prev.map((u) => (u.id === existingId ? data.user : u)));
          showToast('Data pengguna berhasil diperbarui.');
        } else {
          payload.username = formState.username;
          const data = await apiFetch<{ ok: boolean; user: PublicUser }>('/api/admin/users', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          setUsers((prev) => [...prev, data.user]);
          showToast('Pengguna baru berhasil ditambahkan.');
        }
      } else if (modal.type === 'delete') {
        await modal.onConfirm();
      }
      setModal(null);
    } catch (err) {
      setModalError(errorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setModalSubmitting(false);
    }
  }

  function handleDownloadCsv() {
    const header = [
      'No. Transaksi',
      'Tanggal',
      'Waktu',
      'Pelanggan',
      'Kasir',
      'Total',
      'Metode',
      'Status Pesanan',
      'Pembayaran',
    ];
    const rows = filteredTransactions.map((t) => [
      t.id,
      t.date,
      t.time,
      t.customer,
      t.cashier,
      t.total,
      t.method,
      t.orderStatus,
      t.paymentStatus,
    ]);
    const csv = [header, ...rows]
      .map((cols) => cols.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-kopi-ruang-${getLocalTodayIso()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Laporan CSV berhasil diunduh.');
  }

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.assign('/');
  }

  const navItems: NavItem<AdminView>[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon className="nav-icon" /> },
    { id: 'menus', label: 'Kelola Menu', icon: <CupIcon className="nav-icon" /> },
    { id: 'categories', label: 'Kategori', icon: <TagIcon className="nav-icon" /> },
    { id: 'users', label: 'Pengguna', icon: <UsersIcon className="nav-icon" /> },
    { id: 'reports', label: 'Laporan', icon: <ChartIcon className="nav-icon" /> },
  ];

  const metaByView: Record<AdminView, { title: string; subtitle: string }> = {
    dashboard: {
      title: `Selamat datang, ${getFirstName(currentUser?.name, 'Admin')}`,
      subtitle: 'Berikut ringkasan aktivitas kafe hari ini.',
    },
    menus: {
      title: 'Pengelolaan Menu',
      subtitle: 'Kelola daftar menu, harga, dan ketersediaan stok.',
    },
    categories: {
      title: 'Kategori Menu',
      subtitle: 'Kelompokkan menu agar mudah dicari oleh kasir dan pelanggan.',
    },
    users: {
      title: 'Pengelolaan Pengguna',
      subtitle: 'Atur akun login dan hak akses setiap pengguna.',
    },
    reports: {
      title: 'Laporan Transaksi',
      subtitle: 'Pantau performa transaksi dan pendapatan kafe.',
    },
  };

  const activeMeta = metaByView[activeView];

  return (
    <>
      <AppShell
        shellClass="admin-shell"
        sidebarLabel="Menu utama admin"
        navItems={navItems}
        activeView={activeView}
        onSelectView={setActiveView}
        user={currentUser}
        roleLabel="Administrator"
        pageTitle={activeMeta.title}
        pageSubtitle={activeMeta.subtitle}
        onLogout={handleLogout}
        toastMessage={toast}
      >
        {activeView === 'dashboard' && (
          <section className="view-section">
            <div className="stats-grid-4">
              <article className="stat-card">
                <div className="stat-icon stat-icon-coffee"><CupIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Total Menu</span>
                  <strong className="stat-value">{dashboardStats.totalMenus}</strong>
                  <span className="stat-note">{dashboardStats.availableMenus} menu tersedia</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-amber"><CartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Pesanan Hari Ini</span>
                  <strong className="stat-value">{dashboardStats.ordersToday}</strong>
                  <span className="stat-note">{dashboardStats.processingToday} masih diproses</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-blue"><DocumentIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Transaksi Hari Ini</span>
                  <strong className="stat-value">{dashboardStats.ordersToday}</strong>
                  <span className="stat-note">{dashboardStats.unpaidToday} belum dibayar</span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-green"><ChartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Pendapatan Hari Ini</span>
                  <strong className="stat-value">{formatRupiah(dashboardStats.revenue)}</strong>
                  <span className="stat-note">Dari {dashboardStats.paidCount} transaksi lunas</span>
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
                  onClick={() => setActiveView('reports')}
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
                    {dashboardStats.recent.length > 0 ? (
                      dashboardStats.recent.map((tx) => <TransactionRow key={tx.id} tx={tx} />)
                    ) : (
                      <tr>
                        <td colSpan={8} className="empty-row">Belum ada transaksi tercatat.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}

        {activeView === 'menus' && (
          <section className="view-section">
            <div className="toolbar-row">
              <div className="toolbar-filters">
                <div className="search-wrap">
                  <SearchIcon />
                  <input
                    type="text"
                    className="toolbar-input"
                    placeholder="Cari nama menu..."
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                  />
                </div>
                <select
                  className="toolbar-select"
                  aria-label="Filter kategori menu"
                  value={menuCatFilter}
                  onChange={(e) => setMenuCatFilter(e.target.value)}
                >
                  <option value="">Semua</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <button type="button" className="btn-espresso" onClick={() => openMenuModal()}>
                + Tambah Menu
              </button>
            </div>

            <section className="panel-card">
              <div className="panel-card-header">
                <div>
                  <h2 className="card-title">Daftar Menu</h2>
                  <p className="card-subtitle">{filteredMenus.length} menu ditemukan</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Nama Menu</th>
                      <th>Kategori</th>
                      <th>Harga</th>
                      <th>Stok</th>
                      <th>Status</th>
                      <th>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMenus.length > 0 ? (
                      filteredMenus.map((m) => {
                        const available = Number(m.stock) > 0;
                        return (
                          <tr key={m.id}>
                            <td>
                              <div className="menu-name-cell">
                                <div className="menu-thumb">
                                  {m.image ? (
                                    <img className="menu-thumb-img" src={m.image} alt={m.name} />
                                  ) : (
                                    <CupIcon />
                                  )}
                                </div>
                                <span className="cell-strong">{m.name}</span>
                              </div>
                            </td>
                            <td>{catMap[m.categoryId] || '-'}</td>
                            <td className="cell-strong">{formatRupiah(m.price)}</td>
                            <td>{Number(m.stock)} porsi</td>
                            <td>
                              <span className={`pill-badge ${available ? 'pill-green' : 'pill-gray'}`}>
                                <i className="pill-dot" />
                                {available ? 'Tersedia' : 'Habis'}
                              </span>
                            </td>
                            <td>
                              <div className="action-btns">
                                <button
                                  type="button"
                                  className="icon-action-btn"
                                  title="Ubah menu"
                                  aria-label={`Ubah ${m.name}`}
                                  onClick={() => openMenuModal(m)}
                                >
                                  <EditIcon />
                                </button>
                                <button
                                  type="button"
                                  className="icon-action-btn delete"
                                  title="Hapus menu"
                                  aria-label={`Hapus ${m.name}`}
                                  onClick={() =>
                                    openDeleteModal(m.name, async () => {
                                      await apiFetch(`/api/admin/menus/${m.id}`, { method: 'DELETE' });
                                      setMenus((prev) => prev.filter((item) => item.id !== m.id));
                                      showToast('Menu berhasil dihapus.');
                                    })
                                  }
                                >
                                  <DeleteIcon />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="empty-row">Tidak ada menu yang cocok.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}

        {activeView === 'categories' && (
          <section className="view-section">
            <div className="info-banner">
              <div className="info-banner-icon"><TagIcon /></div>
              <div>
                <strong className="info-banner-title">Apa fungsi kategori?</strong>
                <p className="info-banner-desc">
                  Kategori digunakan sebagai pilihan pada form menu dan filter di halaman pemesanan.
                </p>
              </div>
            </div>

            <div className="action-right-row">
              <button type="button" className="btn-espresso" onClick={() => openCategoryModal()}>
                + Tambah Kategori
              </button>
            </div>

            <section className="panel-card">
              <div className="panel-card-header">
                <div>
                  <h2 className="card-title">Daftar Kategori</h2>
                  <p className="card-subtitle">
                    {categories.length} kategori digunakan untuk {menus.length} menu
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Nama Kategori</th>
                      <th>Deskripsi</th>
                      <th>Jumlah Menu</th>
                      <th>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.length > 0 ? (
                      categories.map((c) => {
                        const count = menus.filter((m) => m.categoryId === c.id).length;
                        return (
                          <tr key={c.id}>
                            <td className="cell-strong">{c.name}</td>
                            <td>{c.description}</td>
                            <td>{count} menu</td>
                            <td>
                              <div className="action-btns">
                                <button
                                  type="button"
                                  className="icon-action-btn"
                                  title="Ubah kategori"
                                  aria-label={`Ubah ${c.name}`}
                                  onClick={() => openCategoryModal(c)}
                                >
                                  <EditIcon />
                                </button>
                                <button
                                  type="button"
                                  className="icon-action-btn delete"
                                  title="Hapus kategori"
                                  aria-label={`Hapus ${c.name}`}
                                  onClick={() =>
                                    openDeleteModal(c.name, async () => {
                                      await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                                      setCategories((prev) => prev.filter((item) => item.id !== c.id));
                                      showToast('Kategori berhasil dihapus.');
                                    })
                                  }
                                >
                                  <DeleteIcon />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4} className="empty-row">Belum ada kategori.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}

        {activeView === 'users' && (
          <section className="view-section">
            <div className="info-banner">
              <div className="info-banner-icon"><UsersIcon /></div>
              <div>
                <strong className="info-banner-title">Apa fungsi role?</strong>
                <p className="info-banner-desc">
                  Admin mengelola sistem, Kasir menangani transaksi, dan Pelanggan hanya melihat serta memesan menu.
                </p>
              </div>
            </div>

            <div className="action-right-row">
              <button type="button" className="btn-espresso" onClick={() => openUserModal()}>
                + Tambah Pengguna
              </button>
            </div>

            <section className="panel-card">
              <div className="panel-card-header">
                <div>
                  <h2 className="card-title">Daftar Akun Pengguna</h2>
                  <p className="card-subtitle">{users.length} akun dapat mengakses sistem</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Nama Lengkap</th>
                      <th>Username Login</th>
                      <th>Hak Akses</th>
                      <th>Status Akun</th>
                      <th>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.length > 0 ? (
                      users.map((u) => {
                        const roleClass = u.role === 'Admin' ? 'pill-caramel' : 'pill-green';
                        const isActive = u.active !== false;
                        return (
                          <tr key={u.id}>
                            <td className="cell-strong">{u.name}</td>
                            <td>{u.username}</td>
                            <td>
                              <span className={`pill-badge ${roleClass}`}>
                                <i className="pill-dot" />
                                {u.role}
                              </span>
                            </td>
                            <td>
                              <span className={`pill-badge ${isActive ? 'pill-green' : 'pill-gray'}`}>
                                <i className="pill-dot" />
                                {isActive ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td>
                              <div className="action-btns">
                                <button
                                  type="button"
                                  className="icon-action-btn"
                                  title="Ubah pengguna"
                                  aria-label={`Ubah ${u.name}`}
                                  onClick={() => openUserModal(u)}
                                >
                                  <EditIcon />
                                </button>
                                <button
                                  type="button"
                                  className="icon-action-btn delete"
                                  title="Hapus pengguna"
                                  aria-label={`Hapus ${u.name}`}
                                  onClick={() =>
                                    openDeleteModal(`${u.name} (@${u.username})`, async () => {
                                      await apiFetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
                                      setUsers((prev) => prev.filter((item) => item.id !== u.id));
                                      showToast('Pengguna berhasil dihapus.');
                                    })
                                  }
                                >
                                  <DeleteIcon />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="empty-row">Belum ada akun pengguna.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}

        {activeView === 'reports' && (
          <section className="view-section">
            <div className="stats-grid-2">
              <article className="stat-card">
                <div className="stat-icon stat-icon-coffee"><DocumentIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Total Transaksi</span>
                  <strong className="stat-value">{filteredTransactions.length}</strong>
                  <span className="stat-note">
                    {reportStart || reportEnd
                      ? `Periode ${reportStart || '...'} s/d ${reportEnd || '...'}`
                      : 'Semua periode'}
                  </span>
                </div>
              </article>

              <article className="stat-card">
                <div className="stat-icon stat-icon-green"><ChartIcon /></div>
                <div className="stat-body">
                  <span className="stat-label">Total Pendapatan</span>
                  <strong className="stat-value">{formatRupiah(reportStats.totalRev)}</strong>
                  <span className="stat-note">Rata-rata {formatRupiah(reportStats.avg)}</span>
                </div>
              </article>
            </div>

            <section className="filter-card">
              <div className="filter-group">
                <label htmlFor="report-start" className="filter-label">Tanggal mulai</label>
                <input
                  type="date"
                  id="report-start"
                  className="toolbar-input date-input"
                  value={reportStart}
                  onChange={(e) => setReportStart(e.target.value)}
                />
              </div>
              <div className="filter-group">
                <label htmlFor="report-end" className="filter-label">Tanggal akhir</label>
                <input
                  type="date"
                  id="report-end"
                  className="toolbar-input date-input"
                  value={reportEnd}
                  onChange={(e) => setReportEnd(e.target.value)}
                />
              </div>
              <div className="filter-group filter-search-group">
                <label htmlFor="report-search" className="filter-label">&nbsp;</label>
                <div className="search-wrap full">
                  <SearchIcon />
                  <input
                    type="text"
                    id="report-search"
                    className="toolbar-input"
                    placeholder="Cari nomor transaksi..."
                    value={reportSearch}
                    onChange={(e) => setReportSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="filter-actions">
                <button type="button" className="btn-outline" onClick={handleDownloadCsv}>
                  Unduh Laporan
                </button>
              </div>
            </section>

            <section className="panel-card">
              <div className="panel-card-header">
                <div>
                  <h2 className="card-title">Riwayat Transaksi</h2>
                  <p className="card-subtitle">
                    Menampilkan seluruh {filteredTransactions.length} transaksi
                  </p>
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
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.length > 0 ? (
                      filteredTransactions.map((tx) => <TransactionRow key={tx.id} tx={tx} />)
                    ) : (
                      <tr>
                        <td colSpan={8} className="empty-row">Tidak ada transaksi pada filter ini.</td>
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
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">
                {modal.type === 'menu' && (modal.existing ? 'Ubah Menu' : 'Tambah Menu Baru')}
                {modal.type === 'category' &&
                  (modal.existing ? 'Ubah Kategori' : 'Tambah Kategori Baru')}
                {modal.type === 'user' &&
                  (modal.existing ? 'Ubah Pengguna' : 'Tambah Pengguna Baru')}
                {modal.type === 'delete' && 'Konfirmasi Hapus'}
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

            {modalError && <div className="modal-alert">{modalError}</div>}

            <form className="modal-form" onSubmit={handleModalSubmit}>
              {modal.type === 'menu' && (
                <>
                  <div className="modal-field">
                    <label htmlFor="m-name">Nama Menu</label>
                    <input
                      id="m-name"
                      type="text"
                      required
                      placeholder="Contoh: Caramel Latte"
                      value={formState.name || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                    />
                  </div>
                  <div className="modal-field">
                    <label htmlFor="m-cat">Kategori</label>
                    <select
                      id="m-cat"
                      required
                      value={formState.categoryId || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, categoryId: e.target.value }))}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="modal-field">
                    <label htmlFor="m-price">Harga (Rp)</label>
                    <input
                      id="m-price"
                      type="number"
                      min="0"
                      required
                      placeholder="25000"
                      value={formState.price || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, price: e.target.value }))}
                    />
                  </div>
                  <div className="modal-field">
                    <label htmlFor="m-stock">Stok (porsi)</label>
                    <input
                      id="m-stock"
                      type="number"
                      min="0"
                      required
                      value={formState.stock ?? '10'}
                      onChange={(e) => setFormState((s) => ({ ...s, stock: e.target.value }))}
                    />
                  </div>
                </>
              )}

              {modal.type === 'category' && (
                <>
                  <div className="modal-field">
                    <label htmlFor="c-name">Nama Kategori</label>
                    <input
                      id="c-name"
                      type="text"
                      required
                      placeholder="Contoh: Minuman Dingin"
                      value={formState.name || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                    />
                  </div>
                  <div className="modal-field">
                    <label htmlFor="c-desc">Deskripsi</label>
                    <textarea
                      id="c-desc"
                      rows={3}
                      placeholder="Jelaskan kategori menu..."
                      value={formState.description || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                    />
                  </div>
                </>
              )}

              {modal.type === 'user' && (
                <>
                  <div className="modal-field">
                    <label htmlFor="u-name">Nama Lengkap</label>
                    <input
                      id="u-name"
                      type="text"
                      required
                      placeholder="Nama lengkap"
                      value={formState.name || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                    />
                  </div>
                  {!modal.existing && (
                    <div className="modal-field">
                      <label htmlFor="u-username">Username Login</label>
                      <input
                        id="u-username"
                        type="text"
                        required
                        placeholder="Contoh: siti.kasir"
                        value={formState.username || ''}
                        onChange={(e) => setFormState((s) => ({ ...s, username: e.target.value }))}
                      />
                    </div>
                  )}
                  <div className="modal-field">
                    <label htmlFor="u-role">Hak Akses (Role)</label>
                    <select
                      id="u-role"
                      value={formState.role || 'Pelanggan'}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, role: e.target.value as UserRole }))
                      }
                    >
                      <option value="Admin">Admin</option>
                      <option value="Kasir">Kasir</option>
                      <option value="Pelanggan">Pelanggan</option>
                    </select>
                  </div>
                  <div className="modal-field">
                    <label htmlFor="u-active">Status Akun</label>
                    <select
                      id="u-active"
                      value={formState.active || 'true'}
                      onChange={(e) => setFormState((s) => ({ ...s, active: e.target.value }))}
                    >
                      <option value="true">Aktif</option>
                      <option value="false">Nonaktif</option>
                    </select>
                  </div>
                  <div className="modal-field">
                    <label htmlFor="u-pass">
                      {modal.existing ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password'}
                    </label>
                    <input
                      id="u-pass"
                      type="password"
                      required={!modal.existing}
                      placeholder="Minimal 6 karakter"
                      value={formState.password || ''}
                      onChange={(e) => setFormState((s) => ({ ...s, password: e.target.value }))}
                    />
                  </div>
                </>
              )}

              {modal.type === 'delete' && (
                <p style={{ fontSize: '0.86rem', lineHeight: 1.5, color: '#554c46' }}>
                  Apakah Anda yakin ingin menghapus <strong>{modal.label}</strong>? Tindakan ini tidak
                  dapat dibatalkan.
                </p>
              )}

              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setModal(null)}>
                  Batal
                </button>
                <button
                  type="submit"
                  className={modal.type === 'delete' ? 'btn-danger' : 'btn-espresso'}
                  disabled={modalSubmitting}
                >
                  {modal.type === 'delete'
                    ? 'Hapus'
                    : modal.existing
                      ? 'Simpan Perubahan'
                      : modal.type === 'menu'
                        ? 'Tambah Menu'
                        : modal.type === 'category'
                          ? 'Tambah Kategori'
                          : 'Tambah Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <HelpWidget
        title="Bantuan Admin"
        items={[
          { label: 'Kelola Menu:', text: ' Tambah, ubah harga, atau atur stok menu kafe.' },
          { label: 'Kategori:', text: ' Kelompokkan menu agar rapi saat pemesanan.' },
          { label: 'Pengguna:', text: ' Kelola akun Admin, Kasir, dan Pelanggan.' },
          { label: 'Laporan:', text: ' Filter tanggal transaksi dan unduh file CSV.' },
        ]}
      />
    </>
  );
}
