(() => {
  const state = {
    currentUser: null,
    activeView: 'dashboard',
    menus: [],
    categories: [],
    users: [],
    transactions: [],
  };

  const VIEW_META = {
    dashboard: {
      title: () => `Selamat datang, ${getFirstName(state.currentUser?.name || 'Admin')}`,
      subtitle: 'Berikut ringkasan aktivitas kafe hari ini.',
    },
    menus: {
      title: () => 'Pengelolaan Menu',
      subtitle: 'Kelola daftar menu, harga, dan ketersediaan stok.',
    },
    categories: {
      title: () => 'Kategori Menu',
      subtitle: 'Kelompokkan menu agar mudah dicari oleh kasir dan pelanggan.',
    },
    users: {
      title: () => 'Pengelolaan Pengguna',
      subtitle: 'Atur akun login dan hak akses setiap pengguna.',
    },
    reports: {
      title: () => 'Laporan Transaksi',
      subtitle: 'Pantau performa transaksi dan pendapatan kafe.',
    },
  };

  // DOM References
  const sidebar = document.getElementById('sidebar');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const navItems = document.querySelectorAll('.nav-item');
  const viewSections = {
    dashboard: document.getElementById('view-dashboard'),
    menus: document.getElementById('view-menus'),
    categories: document.getElementById('view-categories'),
    users: document.getElementById('view-users'),
    reports: document.getElementById('view-reports'),
  };

  const pageTitle = document.getElementById('page-title');
  const pageSubtitle = document.getElementById('page-subtitle');
  const currentDateEl = document.getElementById('current-date');
  const sidebarAvatar = document.getElementById('sidebar-avatar');
  const topbarAvatar = document.getElementById('topbar-avatar');
  const sidebarName = document.getElementById('sidebar-name');
  const logoutBtn = document.getElementById('logout-btn');

  // Filter / Search Controls
  const menuSearch = document.getElementById('menu-search');
  const menuCatFilter = document.getElementById('menu-category-filter');
  const reportStart = document.getElementById('report-start');
  const reportEnd = document.getElementById('report-end');
  const reportSearch = document.getElementById('report-search');
  const downloadReportBtn = document.getElementById('download-report-btn');

  // Action Buttons
  const viewAllTxBtn = document.getElementById('view-all-tx-btn');
  const addMenuBtn = document.getElementById('add-menu-btn');
  const addCategoryBtn = document.getElementById('add-category-btn');
  const addUserBtn = document.getElementById('add-user-btn');

  // Modal & Toast
  const modalOverlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalAlert = document.getElementById('modal-alert');
  const modalForm = document.getElementById('modal-form');
  const modalClose = document.getElementById('modal-close');
  const toastEl = document.getElementById('toast');

  // Help Popover
  const helpTrigger = document.getElementById('help-trigger');
  const helpPopover = document.getElementById('help-popover');
  const helpClose = document.getElementById('help-close');

  const ICON_EDIT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
  const ICON_DELETE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`;
  const ICON_CUP = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>`;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRupiah(amount) {
    return 'Rp' + Number(amount || 0).toLocaleString('id-ID');
  }

  function formatTxDateTime(dateStr, timeStr) {
    if (!dateStr) return timeStr || '-';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return `${dateStr} ${timeStr || ''}`.trim();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
    return `${Number(parts[2])} ${months[mIdx]} ${parts[0]}, ${timeStr || ''}`.trim();
  }

  function getFirstName(fullName) {
    return String(fullName || 'Admin').trim().split(/\s+/)[0];
  }

  function getInitials(fullName) {
    const words = String(fullName || 'AD').trim().split(/\s+/).filter(Boolean);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) {
      window.location.href = '/';
      throw new Error(data.message || 'Sesi berakhir');
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.message || 'Permintaan gagal');
    }
    return data;
  }

  function closeMobileSidebar() {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.add('hidden');
  }

  function switchView(viewName) {
    if (!viewSections[viewName]) return;
    state.activeView = viewName;

    navItems.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
    });

    Object.entries(viewSections).forEach(([key, section]) => {
      section.classList.toggle('hidden', key !== viewName);
    });

    const meta = VIEW_META[viewName];
    pageTitle.textContent = meta.title();
    pageSubtitle.textContent = meta.subtitle;
    closeMobileSidebar();
  }

  // Rendering Functions
  function renderTransactionRow(tx) {
    const orderBadge =
      tx.orderStatus === 'Selesai'
        ? `<span class="pill-badge pill-green"><i class="pill-dot"></i>Selesai</span>`
        : `<span class="pill-badge pill-amber"><i class="pill-dot"></i>${escapeHtml(tx.orderStatus)}</span>`;
    const payBadge =
      tx.paymentStatus === 'Lunas'
        ? `<span class="pill-badge pill-green"><i class="pill-dot"></i>Lunas</span>`
        : `<span class="pill-badge pill-amber"><i class="pill-dot"></i>${escapeHtml(tx.paymentStatus)}</span>`;

    return `
      <tr>
        <td class="cell-strong">${escapeHtml(tx.id)}</td>
        <td>${escapeHtml(formatTxDateTime(tx.date, tx.time))}</td>
        <td class="cell-strong">${escapeHtml(tx.customer)}</td>
        <td>${escapeHtml(tx.cashier)}</td>
        <td class="cell-strong">${escapeHtml(formatRupiah(tx.total))}</td>
        <td>${escapeHtml(tx.method)}</td>
        <td>${orderBadge}</td>
        <td>${payBadge}</td>
      </tr>
    `;
  }

  function renderDashboard() {
    const today = new Date().toISOString().slice(0, 10);
    const todayTx = state.transactions.filter((t) => t.date === today);
    const txToCount = todayTx.length > 0 ? todayTx : state.transactions;
    const paidTx = txToCount.filter((t) => t.paymentStatus === 'Lunas');
    const revenue = paidTx.reduce((sum, t) => sum + Number(t.total || 0), 0);

    document.getElementById('stat-total-menus').textContent = state.menus.length;
    document.getElementById('stat-available-menus').textContent = `${
      state.menus.filter((m) => Number(m.stock) > 0).length
    } menu tersedia`;

    document.getElementById('stat-orders-today').textContent = txToCount.length;
    document.getElementById('stat-processing-today').textContent = `${
      txToCount.filter((t) => t.orderStatus !== 'Selesai').length
    } masih diproses`;

    document.getElementById('stat-tx-today').textContent = txToCount.length;
    document.getElementById('stat-unpaid-today').textContent = `${
      txToCount.filter((t) => t.paymentStatus !== 'Lunas').length
    } belum dibayar`;

    document.getElementById('stat-revenue-today').textContent = formatRupiah(revenue);
    document.getElementById('stat-paid-count').textContent = `Dari ${paidTx.length} transaksi lunas`;

    const recentBody = document.getElementById('recent-tx-tbody');
    const recent = state.transactions.slice(0, 5);
    recentBody.innerHTML =
      recent.length > 0
        ? recent.map(renderTransactionRow).join('')
        : `<tr><td colspan="8" class="empty-row">Belum ada transaksi tercatat.</td></tr>`;
  }

  function renderMenus() {
    const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));

    // Refresh category filter options preserving selection
    const currentFilter = menuCatFilter.value;
    menuCatFilter.innerHTML =
      `<option value="">Semua</option>` +
      state.categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if (state.categories.some((c) => c.id === currentFilter)) {
      menuCatFilter.value = currentFilter;
    }

    const q = menuSearch.value.trim().toLowerCase();
    const catId = menuCatFilter.value;
    const filtered = state.menus.filter((m) => {
      const matchName = !q || m.name.toLowerCase().includes(q);
      const matchCat = !catId || m.categoryId === catId;
      return matchName && matchCat;
    });

    document.getElementById('menus-count-sub').textContent = `${filtered.length} menu ditemukan`;
    const tbody = document.getElementById('menus-tbody');

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-row">Tidak ada menu yang cocok.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((m) => {
        const available = Number(m.stock) > 0;
        const statusBadge = available
          ? `<span class="pill-badge pill-green"><i class="pill-dot"></i>Tersedia</span>`
          : `<span class="pill-badge pill-gray"><i class="pill-dot"></i>Habis</span>`;
        const thumbHtml = m.image
          ? `<img class="menu-thumb-img" src="${escapeHtml(m.image)}" alt="${escapeHtml(m.name)}" />`
          : ICON_CUP;
        return `
          <tr>
            <td>
              <div class="menu-name-cell">
                <div class="menu-thumb">${thumbHtml}</div>
                <span class="cell-strong">${escapeHtml(m.name)}</span>
              </div>
            </td>
            <td>${escapeHtml(catMap[m.categoryId] || '-')}</td>
            <td class="cell-strong">${escapeHtml(formatRupiah(m.price))}</td>
            <td>${Number(m.stock)} porsi</td>
            <td>${statusBadge}</td>
            <td>
              <div class="action-btns">
                <button type="button" class="icon-action-btn edit-menu-btn" data-id="${escapeHtml(m.id)}" title="Ubah menu" aria-label="Ubah ${escapeHtml(m.name)}">${ICON_EDIT}</button>
                <button type="button" class="icon-action-btn delete delete-menu-btn" data-id="${escapeHtml(m.id)}" title="Hapus menu" aria-label="Hapus ${escapeHtml(m.name)}">${ICON_DELETE}</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderCategories() {
    document.getElementById('categories-count-sub').textContent = `${state.categories.length} kategori digunakan untuk ${state.menus.length} menu`;
    const tbody = document.getElementById('categories-tbody');

    if (state.categories.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-row">Belum ada kategori.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.categories
      .map((c) => {
        const count = state.menus.filter((m) => m.categoryId === c.id).length;
        return `
          <tr>
            <td class="cell-strong">${escapeHtml(c.name)}</td>
            <td>${escapeHtml(c.description)}</td>
            <td>${count} menu</td>
            <td>
              <div class="action-btns">
                <button type="button" class="icon-action-btn edit-cat-btn" data-id="${escapeHtml(c.id)}" title="Ubah kategori" aria-label="Ubah ${escapeHtml(c.name)}">${ICON_EDIT}</button>
                <button type="button" class="icon-action-btn delete delete-cat-btn" data-id="${escapeHtml(c.id)}" title="Hapus kategori" aria-label="Hapus ${escapeHtml(c.name)}">${ICON_DELETE}</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderUsers() {
    document.getElementById('users-count-sub').textContent = `${state.users.length} akun dapat mengakses sistem`;
    const tbody = document.getElementById('users-tbody');

    if (state.users.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-row">Belum ada akun pengguna.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.users
      .map((u) => {
        const roleClass = u.role === 'Admin' ? 'pill-caramel' : 'pill-green';
        const statusBadge = u.active !== false
          ? `<span class="pill-badge pill-green"><i class="pill-dot"></i>Aktif</span>`
          : `<span class="pill-badge pill-gray"><i class="pill-dot"></i>Nonaktif</span>`;
        return `
          <tr>
            <td class="cell-strong">${escapeHtml(u.name)}</td>
            <td>${escapeHtml(u.username)}</td>
            <td><span class="pill-badge ${roleClass}"><i class="pill-dot"></i>${escapeHtml(u.role)}</span></td>
            <td>${statusBadge}</td>
            <td>
              <div class="action-btns">
                <button type="button" class="icon-action-btn edit-user-btn" data-id="${escapeHtml(u.id)}" title="Ubah pengguna" aria-label="Ubah ${escapeHtml(u.name)}">${ICON_EDIT}</button>
                <button type="button" class="icon-action-btn delete delete-user-btn" data-id="${escapeHtml(u.id)}" title="Hapus pengguna" aria-label="Hapus ${escapeHtml(u.name)}">${ICON_DELETE}</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function getFilteredTransactions() {
    const start = reportStart.value;
    const end = reportEnd.value;
    const q = reportSearch.value.trim().toLowerCase();

    return state.transactions.filter((t) => {
      if (start && t.date < start) return false;
      if (end && t.date > end) return false;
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
  }

  function renderReports() {
    const list = getFilteredTransactions();
    const totalRev = list.reduce((sum, t) => sum + Number(t.total || 0), 0);
    const avg = list.length > 0 ? Math.round(totalRev / list.length) : 0;

    document.getElementById('report-total-tx').textContent = list.length;
    const startVal = reportStart.value;
    const endVal = reportEnd.value;
    document.getElementById('report-period-label').textContent =
      startVal || endVal ? `Periode ${startVal || '...'} s/d ${endVal || '...'}` : 'Semua periode';

    document.getElementById('report-total-rev').textContent = formatRupiah(totalRev);
    document.getElementById('report-avg-rev').textContent = `Rata-rata ${formatRupiah(avg)}`;
    document.getElementById('report-count-sub').textContent = `Menampilkan seluruh ${list.length} transaksi`;

    const tbody = document.getElementById('report-tx-tbody');
    tbody.innerHTML =
      list.length > 0
        ? list.map(renderTransactionRow).join('')
        : `<tr><td colspan="8" class="empty-row">Tidak ada transaksi pada filter ini.</td></tr>`;
  }

  function renderAll() {
    renderDashboard();
    renderMenus();
    renderCategories();
    renderUsers();
    renderReports();
  }

  // Modal Helper
  let modalSubmitHandler = null;

  function openModal({ title, fieldsHtml, submitLabel = 'Simpan', danger = false, onSubmit }) {
    modalTitle.textContent = title;
    modalAlert.classList.add('hidden');
    modalAlert.textContent = '';
    modalForm.innerHTML =
      fieldsHtml +
      `<div class="modal-footer">
        <button type="button" class="btn-outline" id="modal-cancel-btn">Batal</button>
        <button type="submit" class="${danger ? 'btn-danger' : 'btn-espresso'}">${escapeHtml(submitLabel)}</button>
      </div>`;
    modalSubmitHandler = onSubmit;
    modalOverlay.classList.remove('hidden');

    document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
    const firstInput = modalForm.querySelector('input, select, textarea');
    if (firstInput) firstInput.focus();
  }

  function closeModal() {
    modalOverlay.classList.add('hidden');
    modalSubmitHandler = null;
  }

  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  modalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!modalSubmitHandler) return;
    modalAlert.classList.add('hidden');
    try {
      await modalSubmitHandler(new FormData(modalForm));
      closeModal();
    } catch (err) {
      modalAlert.textContent = err.message || 'Terjadi kesalahan.';
      modalAlert.classList.remove('hidden');
    }
  });

  // Menu CRUD Modals
  function openMenuModal(existing = null) {
    const catOptions = state.categories
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${existing?.categoryId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
      )
      .join('');

    openModal({
      title: existing ? 'Ubah Menu' : 'Tambah Menu Baru',
      submitLabel: existing ? 'Simpan Perubahan' : 'Tambah Menu',
      fieldsHtml: `
        <div class="modal-field">
          <label for="m-name">Nama Menu</label>
          <input id="m-name" name="name" type="text" required value="${escapeHtml(existing?.name || '')}" placeholder="Contoh: Caramel Latte" />
        </div>
        <div class="modal-field">
          <label for="m-cat">Kategori</label>
          <select id="m-cat" name="categoryId" required>${catOptions}</select>
        </div>
        <div class="modal-field">
          <label for="m-price">Harga (Rp)</label>
          <input id="m-price" name="price" type="number" min="0" required value="${existing ? existing.price : ''}" placeholder="25000" />
        </div>
        <div class="modal-field">
          <label for="m-stock">Stok (porsi)</label>
          <input id="m-stock" name="stock" type="number" min="0" required value="${existing ? existing.stock : 10}" />
        </div>
      `,
      onSubmit: async (fd) => {
        const payload = {
          name: fd.get('name'),
          categoryId: fd.get('categoryId'),
          price: Number(fd.get('price')),
          stock: Number(fd.get('stock')),
        };
        if (existing) {
          const data = await api(`/api/admin/menus/${existing.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          const idx = state.menus.findIndex((m) => m.id === existing.id);
          if (idx !== -1) state.menus[idx] = data.menu;
          showToast('Menu berhasil diperbarui.');
        } else {
          const data = await api('/api/admin/menus', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.menus.unshift(data.menu);
          showToast('Menu baru berhasil ditambahkan.');
        }
        renderAll();
      },
    });
  }

  // Category CRUD Modals
  function openCategoryModal(existing = null) {
    openModal({
      title: existing ? 'Ubah Kategori' : 'Tambah Kategori Baru',
      submitLabel: existing ? 'Simpan Perubahan' : 'Tambah Kategori',
      fieldsHtml: `
        <div class="modal-field">
          <label for="c-name">Nama Kategori</label>
          <input id="c-name" name="name" type="text" required value="${escapeHtml(existing?.name || '')}" placeholder="Contoh: Minuman Dingin" />
        </div>
        <div class="modal-field">
          <label for="c-desc">Deskripsi</label>
          <textarea id="c-desc" name="description" rows="3" placeholder="Jelaskan kategori menu...">${escapeHtml(existing?.description || '')}</textarea>
        </div>
      `,
      onSubmit: async (fd) => {
        const payload = {
          name: fd.get('name'),
          description: fd.get('description'),
        };
        if (existing) {
          const data = await api(`/api/admin/categories/${existing.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          const idx = state.categories.findIndex((c) => c.id === existing.id);
          if (idx !== -1) state.categories[idx] = data.category;
          showToast('Kategori berhasil diperbarui.');
        } else {
          const data = await api('/api/admin/categories', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.categories.push(data.category);
          showToast('Kategori berhasil ditambahkan.');
        }
        renderAll();
      },
    });
  }

  // User CRUD Modals
  function openUserModal(existing = null) {
    const roles = ['Admin', 'Kasir', 'Pelanggan'];
    const roleOptions = roles
      .map((r) => `<option value="${r}" ${existing?.role === r ? 'selected' : ''}>${r}</option>`)
      .join('');
    const isActive = existing ? existing.active !== false : true;

    openModal({
      title: existing ? 'Ubah Pengguna' : 'Tambah Pengguna Baru',
      submitLabel: existing ? 'Simpan Perubahan' : 'Tambah Pengguna',
      fieldsHtml: `
        <div class="modal-field">
          <label for="u-name">Nama Lengkap</label>
          <input id="u-name" name="name" type="text" required value="${escapeHtml(existing?.name || '')}" placeholder="Nama lengkap" />
        </div>
        ${
          existing
            ? ''
            : `<div class="modal-field">
                 <label for="u-username">Username Login</label>
                 <input id="u-username" name="username" type="text" required placeholder="Contoh: siti.kasir" />
               </div>`
        }
        <div class="modal-field">
          <label for="u-role">Hak Akses (Role)</label>
          <select id="u-role" name="role">${roleOptions}</select>
        </div>
        <div class="modal-field">
          <label for="u-active">Status Akun</label>
          <select id="u-active" name="active">
            <option value="true" ${isActive ? 'selected' : ''}>Aktif</option>
            <option value="false" ${!isActive ? 'selected' : ''}>Nonaktif</option>
          </select>
        </div>
        <div class="modal-field">
          <label for="u-pass">${existing ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password'}</label>
          <input id="u-pass" name="password" type="password" ${existing ? '' : 'required'} placeholder="Minimal 6 karakter" />
        </div>
      `,
      onSubmit: async (fd) => {
        const payload = {
          name: fd.get('name'),
          role: fd.get('role'),
          active: fd.get('active') === 'true',
          password: fd.get('password'),
        };
        if (existing) {
          const data = await api(`/api/admin/users/${existing.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          const idx = state.users.findIndex((u) => u.id === existing.id);
          if (idx !== -1) state.users[idx] = data.user;
          showToast('Data pengguna berhasil diperbarui.');
        } else {
          payload.username = fd.get('username');
          const data = await api('/api/admin/users', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.users.push(data.user);
          showToast('Pengguna baru berhasil ditambahkan.');
        }
        renderAll();
      },
    });
  }

  function confirmDelete(label, onConfirm) {
    openModal({
      title: 'Konfirmasi Hapus',
      submitLabel: 'Hapus',
      danger: true,
      fieldsHtml: `<p style="font-size:0.86rem;line-height:1.5;color:#554c46;">Apakah Anda yakin ingin menghapus <strong>${escapeHtml(label)}</strong>? Tindakan ini tidak dapat dibatalkan.</p>`,
      onSubmit: onConfirm,
    });
  }

  // Event Delegations for Tables
  document.getElementById('menus-tbody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-menu-btn');
    if (editBtn) {
      const menu = state.menus.find((m) => m.id === editBtn.dataset.id);
      if (menu) openMenuModal(menu);
      return;
    }
    const delBtn = e.target.closest('.delete-menu-btn');
    if (delBtn) {
      const menu = state.menus.find((m) => m.id === delBtn.dataset.id);
      if (!menu) return;
      confirmDelete(menu.name, async () => {
        await api(`/api/admin/menus/${menu.id}`, { method: 'DELETE' });
        state.menus = state.menus.filter((m) => m.id !== menu.id);
        renderAll();
        showToast('Menu berhasil dihapus.');
      });
    }
  });

  document.getElementById('categories-tbody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-cat-btn');
    if (editBtn) {
      const cat = state.categories.find((c) => c.id === editBtn.dataset.id);
      if (cat) openCategoryModal(cat);
      return;
    }
    const delBtn = e.target.closest('.delete-cat-btn');
    if (delBtn) {
      const cat = state.categories.find((c) => c.id === delBtn.dataset.id);
      if (!cat) return;
      confirmDelete(cat.name, async () => {
        await api(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
        state.categories = state.categories.filter((c) => c.id !== cat.id);
        renderAll();
        showToast('Kategori berhasil dihapus.');
      });
    }
  });

  document.getElementById('users-tbody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-user-btn');
    if (editBtn) {
      const user = state.users.find((u) => u.id === editBtn.dataset.id);
      if (user) openUserModal(user);
      return;
    }
    const delBtn = e.target.closest('.delete-user-btn');
    if (delBtn) {
      const user = state.users.find((u) => u.id === delBtn.dataset.id);
      if (!user) return;
      confirmDelete(`${user.name} (@${user.username})`, async () => {
        await api(`/api/admin/users/${user.id}`, { method: 'DELETE' });
        state.users = state.users.filter((u) => u.id !== user.id);
        renderAll();
        showToast('Pengguna berhasil dihapus.');
      });
    }
  });

  // Wire Navigation & Toolbar Listeners
  navItems.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
  });

  viewAllTxBtn.addEventListener('click', () => switchView('reports'));
  addMenuBtn.addEventListener('click', () => openMenuModal());
  addCategoryBtn.addEventListener('click', () => openCategoryModal());
  addUserBtn.addEventListener('click', () => openUserModal());

  menuSearch.addEventListener('input', renderMenus);
  menuCatFilter.addEventListener('change', renderMenus);
  reportStart.addEventListener('change', renderReports);
  reportEnd.addEventListener('change', renderReports);
  reportSearch.addEventListener('input', renderReports);

  downloadReportBtn.addEventListener('click', () => {
    const list = getFilteredTransactions();
    const header = ['No. Transaksi', 'Tanggal', 'Waktu', 'Pelanggan', 'Kasir', 'Total', 'Metode', 'Status Pesanan', 'Pembayaran'];
    const rows = list.map((t) => [t.id, t.date, t.time, t.customer, t.cashier, t.total, t.method, t.orderStatus, t.paymentStatus]);
    const csv = [header, ...rows]
      .map((cols) => cols.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-kopi-ruang-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Laporan CSV berhasil diunduh.');
  });

  // Mobile sidebar & Logout
  mobileMenuBtn.addEventListener('click', () => {
    sidebar.classList.add('open');
    sidebarBackdrop.classList.remove('hidden');
  });
  sidebarBackdrop.addEventListener('click', closeMobileSidebar);

  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/';
  });

  // Help Popover
  helpTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = helpPopover.classList.contains('hidden');
    helpPopover.classList.toggle('hidden', !open);
    helpTrigger.setAttribute('aria-expanded', String(open));
  });
  helpClose.addEventListener('click', () => {
    helpPopover.classList.add('hidden');
    helpTrigger.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('click', (e) => {
    if (!helpPopover.classList.contains('hidden') && !helpPopover.contains(e.target) && e.target !== helpTrigger) {
      helpPopover.classList.add('hidden');
      helpTrigger.setAttribute('aria-expanded', 'false');
    }
  });

  // Initial Load
  async function init() {
    currentDateEl.textContent = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());

    try {
      const me = await api('/api/me');
      if (me.user.role !== 'Admin') {
        window.location.href = '/dashboard.html';
        return;
      }
      state.currentUser = me.user;
      const initials = getInitials(me.user.name);
      sidebarAvatar.textContent = initials;
      topbarAvatar.textContent = initials;
      sidebarName.textContent = me.user.name;

      const overview = await api('/api/admin/overview');
      state.menus = overview.menus || [];
      state.categories = overview.categories || [];
      state.users = overview.users || [];
      state.transactions = overview.transactions || [];

      switchView('dashboard');
      renderAll();
    } catch {
      window.location.href = '/';
    }
  }

  init();
})();
