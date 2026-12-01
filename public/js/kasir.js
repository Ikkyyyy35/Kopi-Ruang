(() => {
  const state = {
    currentUser: null,
    activeView: 'dashboard',
    categories: [],
    menus: [],
    orders: [],
    transactions: [],
    customers: [],
    nextOrderId: 'ORD-017',
    posCategoryId: '',
    cart: [], // [{ menuId, name, price, qty }]
  };

  const VIEW_META = {
    dashboard: {
      title: () => `Selamat datang, ${getFirstName(state.currentUser?.name || 'Kasir')}`,
      subtitle: 'Berikut ringkasan aktivitas kafe hari ini.',
    },
    incoming: {
      title: () => 'Pesanan Masuk',
      subtitle: 'Periksa dan perbarui status pesanan yang dikirim pelanggan.',
    },
    pos: {
      title: () => 'Buat Pesanan',
      subtitle: 'Pilih menu dan atur pesanan pelanggan.',
    },
    transactions: {
      title: () => 'Riwayat Transaksi',
      subtitle: 'Pantau pesanan dan pembayaran yang ditangani kasir.',
    },
  };

  // DOM Elements
  const sidebar = document.getElementById('sidebar');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const navItems = document.querySelectorAll('.nav-item');
  const viewSections = {
    dashboard: document.getElementById('view-dashboard'),
    incoming: document.getElementById('view-incoming'),
    pos: document.getElementById('view-pos'),
    transactions: document.getElementById('view-transactions'),
  };

  const pageTitle = document.getElementById('page-title');
  const pageSubtitle = document.getElementById('page-subtitle');
  const currentDateEl = document.getElementById('current-date');
  const sidebarAvatar = document.getElementById('sidebar-avatar');
  const topbarAvatar = document.getElementById('topbar-avatar');
  const sidebarName = document.getElementById('sidebar-name');
  const sidebarRole = document.getElementById('sidebar-role');
  const incomingBadge = document.getElementById('incoming-badge');
  const logoutBtn = document.getElementById('logout-btn');

  // Controls
  const heroNewOrderBtn = document.getElementById('hero-new-order-btn');
  const dashSeeAllBtn = document.getElementById('dash-see-all-btn');
  const incomingFilter = document.getElementById('incoming-status-filter');
  const posSearch = document.getElementById('pos-search');
  const posCategoryPills = document.getElementById('pos-category-pills');
  const posMenuGrid = document.getElementById('pos-menu-grid');
  const posCustomerInput = document.getElementById('pos-customer-input');
  const posNoteInput = document.getElementById('pos-note-input');
  const customersDatalist = document.getElementById('registered-customers-list');
  const cartOrderBadge = document.getElementById('cart-order-badge');
  const cartItemCount = document.getElementById('cart-item-count');
  const cartItemsEl = document.getElementById('pos-cart-items');
  const cartSubtotalEl = document.getElementById('cart-subtotal');
  const cartTotalEl = document.getElementById('cart-total');
  const cartCancelBtn = document.getElementById('cart-cancel-btn');
  const cartPayBtn = document.getElementById('cart-pay-btn');

  const txSearch = document.getElementById('tx-search');
  const txFilter = document.getElementById('tx-filter');
  const txNewOrderBtn = document.getElementById('tx-new-order-btn');

  // Modal & Toast & Help
  const modalOverlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');
  const toastEl = document.getElementById('toast');
  const helpTrigger = document.getElementById('help-trigger');
  const helpPopover = document.getElementById('help-popover');
  const helpClose = document.getElementById('help-close');

  const ICON_TRASH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;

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

  function formatDateTime(dateStr, timeStr) {
    if (!dateStr) return timeStr || '-';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return `${dateStr} ${timeStr || ''}`.trim();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
    return `${Number(parts[2])} ${months[mIdx]} ${parts[0]}, ${timeStr || ''}`.trim();
  }

  function getFirstName(fullName) {
    return String(fullName || 'Kasir').trim().split(/\s+/)[0];
  }

  function getInitials(fullName) {
    const words = String(fullName || 'KR').trim().split(/\s+/).filter(Boolean);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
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

  function getMenuIllustration(menu) {
    const v = menu.visual || '';
    const cat = menu.categoryId || '';

    // Tailored crisp vector illustrations per item type
    if (v === 'iced-coffee' || v === 'iced-tea' || v === 'matcha') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 18h20l-2.5 32a3 3 0 0 1-3 2.7h-9a3 3 0 0 1-3-2.7L22 18Z" />
        <path d="M19 18h26" />
        <path d="M36 18l4-9h6" />
        <rect x="26" y="27" width="5" height="5" rx="1" />
        <rect x="33" y="33" width="5" height="5" rx="1" />
      </svg>`;
    }
    if (v === 'v60') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 14h28l-9 16H27L18 14Z" />
        <path d="M24 30h16l3 18a3 3 0 0 1-3 3H24a3 3 0 0 1-3-3l3-18Z" />
        <path d="M32 30v7" />
        <circle cx="32" cy="42" r="1.5" fill="currentColor" />
      </svg>`;
    }
    if (v === 'water') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M27 10h10v5l3 4v31a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3V19l3-4v-5Z" />
        <path d="M24 28h16" />
        <path d="M24 38h16" />
      </svg>`;
    }
    if (v === 'rice' || v === 'noodle' || cat === 'cat_makanan') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 34h36a18 18 0 0 1-36 0Z" />
        <path d="M22 50h20" />
        <path d="M24 20c0-3 2-5 2-8" />
        <path d="M32 19c0-3 2-5 2-8" />
        <path d="M40 20c0-3 2-5 2-8" />
        <path d="M20 34c2-5 6-8 12-8s10 3 12 8" />
      </svg>`;
    }
    if (v === 'donut') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="32" cy="32" r="18" />
        <circle cx="32" cy="32" r="6" />
        <path d="M22 23l3 2" />
        <path d="M39 21l-2 3" />
        <path d="M42 36l-3-2" />
        <path d="M23 40l3-2" />
      </svg>`;
    }
    if (v === 'fries') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 28h26l-3 22H22l-3-22Z" />
        <path d="M23 28V15h4v13" />
        <path d="M30 28V12h4v16" />
        <path d="M37 28V16h4v12" />
      </svg>`;
    }
    if (v === 'toast' || v === 'snack' || cat === 'cat_camilan') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M16 26a8 8 0 0 1 6-13h20a8 8 0 0 1 6 13v20a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V26Z" />
        <path d="M24 30h16" />
        <path d="M24 37h12" />
      </svg>`;
    }
    // Default hot coffee / chocolate / red velvet cup
    return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16 24h26v14a11 11 0 0 1-11 11h-4a11 11 0 0 1-11-11V24Z" />
      <path d="M42 27h4a5 5 0 0 1 0 10h-4" />
      <path d="M22 14v4" />
      <path d="M29 12v6" />
      <path d="M36 14v4" />
    </svg>`;
  }

  function getVisualThemeClass(categoryId) {
    if (categoryId === 'cat_nonkopi') return 'menu-visual-nonkopi';
    if (categoryId === 'cat_makanan') return 'menu-visual-makanan';
    if (categoryId === 'cat_camilan') return 'menu-visual-cemilan';
    return 'menu-visual-coffee';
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
    Object.entries(viewSections).forEach(([key, sec]) => {
      sec.classList.toggle('hidden', key !== viewName);
    });

    const meta = VIEW_META[viewName];
    pageTitle.textContent = meta.title();
    pageSubtitle.textContent = meta.subtitle;
    closeMobileSidebar();
  }

  function renderTransactionRow(tx, withAction = false) {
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
        <td>${escapeHtml(formatDateTime(tx.date, tx.time))}</td>
        <td class="cell-strong">${escapeHtml(tx.customer)}</td>
        <td>${escapeHtml(tx.cashier)}</td>
        <td class="cell-strong">${escapeHtml(formatRupiah(tx.total))}</td>
        <td>${escapeHtml(tx.method)}</td>
        <td>${orderBadge}</td>
        <td>${payBadge}</td>
        ${
          withAction
            ? `<td><button type="button" class="detail-link-btn view-tx-btn" data-id="${escapeHtml(tx.id)}">Lihat Detail</button></td>`
            : ''
        }
      </tr>
    `;
  }

  function renderDashboard() {
    const today = new Date().toISOString().slice(0, 10);
    const todayTx = state.transactions.filter((t) => t.date === today);
    const list = todayTx.length > 0 ? todayTx : state.transactions;
    const paid = list.filter((t) => t.paymentStatus === 'Lunas');
    const rev = paid.reduce((sum, t) => sum + Number(t.total || 0), 0);

    document.getElementById('dash-orders-today').textContent = list.length;
    document.getElementById('dash-processing-today').textContent = `${
      list.filter((t) => t.orderStatus !== 'Selesai').length
    } masih diproses`;
    document.getElementById('dash-tx-today').textContent = list.length;
    document.getElementById('dash-unpaid-today').textContent = `${
      list.filter((t) => t.paymentStatus !== 'Lunas').length
    } belum dibayar`;
    document.getElementById('dash-revenue-today').textContent = formatRupiah(rev);
    document.getElementById('dash-paid-count').textContent = `Dari ${paid.length} transaksi lunas`;

    const recentBody = document.getElementById('dash-recent-tbody');
    const recent = state.transactions.slice(0, 5);
    recentBody.innerHTML =
      recent.length > 0
        ? recent.map((tx) => renderTransactionRow(tx, false)).join('')
        : `<tr><td colspan="8" class="empty-row">Belum ada transaksi hari ini.</td></tr>`;
  }

  function renderIncomingOrders() {
    const pendingCount = state.orders.filter((o) => o.status === 'Menunggu').length;
    const processingCount = state.orders.filter((o) => o.status === 'Diproses').length;

    document.getElementById('inc-pending-count').textContent = pendingCount;
    document.getElementById('inc-processing-count').textContent = processingCount;

    const attentionCount = pendingCount + processingCount;
    incomingBadge.textContent = attentionCount;
    incomingBadge.classList.toggle('hidden', attentionCount === 0);

    const statusFilter = incomingFilter.value;
    const filtered = state.orders.filter((o) => !statusFilter || o.status === statusFilter);
    document.getElementById('incoming-count-sub').textContent = `${filtered.length} pesanan ditampilkan`;

    const tbody = document.getElementById('incoming-tbody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-row">Tidak ada pesanan ditemukan.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((o) => {
        let pillClass = 'pill-amber';
        if (o.status === 'Selesai') pillClass = 'pill-green';
        if (o.status === 'Menunggu') pillClass = 'pill-caramel';
        return `
          <tr>
            <td class="cell-strong">${escapeHtml(o.id)}</td>
            <td>${escapeHtml(o.customer)}</td>
            <td>${escapeHtml(formatDateTime(o.date, o.time))}</td>
            <td class="cell-strong">${escapeHtml(formatRupiah(o.total))}</td>
            <td><span class="pill-badge ${pillClass}"><i class="pill-dot"></i>${escapeHtml(o.status)}</span></td>
            <td><button type="button" class="detail-link-btn view-order-btn" data-id="${escapeHtml(o.id)}">Lihat Detail</button></td>
          </tr>
        `;
      })
      .join('');
  }

  function renderPosCatalog() {
    const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));

    // Category Pills
    posCategoryPills.innerHTML =
      `<button type="button" class="cat-pill ${state.posCategoryId === '' ? 'active' : ''}" data-cat="">Semua</button>` +
      state.categories
        .map(
          (c) =>
            `<button type="button" class="cat-pill ${state.posCategoryId === c.id ? 'active' : ''}" data-cat="${escapeHtml(
              c.id
            )}">${escapeHtml(c.name)}</button>`
        )
        .join('');

    // Registered customers datalist
    customersDatalist.innerHTML = state.customers
      .map((c) => `<option value="${escapeHtml(c.name)}">@${escapeHtml(c.username)}</option>`)
      .join('');

    const q = posSearch.value.trim().toLowerCase();
    const filtered = state.menus.filter((m) => {
      const matchName = !q || m.name.toLowerCase().includes(q);
      const matchCat = !state.posCategoryId || m.categoryId === state.posCategoryId;
      return matchName && matchCat;
    });

    if (filtered.length === 0) {
      posMenuGrid.innerHTML = `<div class="cart-empty" style="grid-column:1/-1;">Menu tidak ditemukan.</div>`;
      return;
    }

    posMenuGrid.innerHTML = filtered
      .map((m) => {
        const soldOut = Number(m.stock) <= 0;
        const themeClass = getVisualThemeClass(m.categoryId);
        const visualHtml = m.image
          ? `<img class="menu-card-img" src="${escapeHtml(m.image)}" alt="${escapeHtml(m.name)}" loading="lazy" />`
          : getMenuIllustration(m);
        return `
          <article class="menu-card ${soldOut ? 'out-of-stock' : ''}">
            <div class="menu-card-visual ${themeClass}">
              ${visualHtml}
              ${soldOut ? `<span class="habis-badge">HABIS</span>` : ''}
            </div>
            <span class="menu-card-cat">${escapeHtml(catMap[m.categoryId] || 'Menu')}</span>
            <h3 class="menu-card-name">${escapeHtml(m.name)}</h3>
            <div class="menu-card-meta">
              <span class="menu-card-price">${escapeHtml(formatRupiah(m.price))}</span>
              <span class="menu-card-stock">Stok: ${Number(m.stock)}</span>
            </div>
            <button
              type="button"
              class="btn-add-item"
              data-id="${escapeHtml(m.id)}"
              ${soldOut ? 'disabled' : ''}
            >
              ${soldOut ? 'Stok Habis' : '+ Tambah'}
            </button>
          </article>
        `;
      })
      .join('');
  }

  function renderCart() {
    cartOrderBadge.textContent = `#${state.nextOrderId}`;
    const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    cartItemCount.textContent = `${totalQty} item dipilih`;
    cartSubtotalEl.textContent = formatRupiah(totalAmount);
    cartTotalEl.textContent = formatRupiah(totalAmount);

    if (state.cart.length === 0) {
      cartItemsEl.innerHTML = `<div class="cart-empty">Belum ada menu dipilih.<br/>Klik <strong>+ Tambah</strong> di katalog untuk mulai.</div>`;
      return;
    }

    cartItemsEl.innerHTML = state.cart
      .map(
        (item) => `
        <div class="cart-item-row">
          <div class="cart-item-top">
            <div>
              <div class="cart-item-name">${escapeHtml(item.name)}</div>
              <div class="cart-item-unit">${escapeHtml(formatRupiah(item.price))}</div>
            </div>
            <div class="qty-controls">
              <button type="button" class="qty-btn qty-dec" data-id="${escapeHtml(item.menuId)}" aria-label="Kurangi">-</button>
              <span class="qty-val">${item.qty}</span>
              <button type="button" class="qty-btn qty-inc" data-id="${escapeHtml(item.menuId)}" aria-label="Tambah">+</button>
            </div>
          </div>
          <div class="cart-item-bottom">
            <span class="cart-item-subtotal">${escapeHtml(formatRupiah(item.price * item.qty))}</span>
            <button type="button" class="cart-remove-btn" data-id="${escapeHtml(item.menuId)}" title="Hapus item" aria-label="Hapus ${escapeHtml(item.name)}">
              ${ICON_TRASH}
            </button>
          </div>
        </div>
      `
      )
      .join('');
  }

  function renderTransactions() {
    const today = new Date().toISOString().slice(0, 10);
    const todayTx = state.transactions.filter((t) => t.date === today);
    const baseList = todayTx.length > 0 ? todayTx : state.transactions;
    const paidCount = baseList.filter((t) => t.paymentStatus === 'Lunas').length;
    const unpaidCount = baseList.filter((t) => t.paymentStatus !== 'Lunas').length;

    document.getElementById('tx-total-count').textContent = baseList.length;
    document.getElementById('tx-paid-count').textContent = paidCount;
    document.getElementById('tx-unpaid-note').textContent = `${unpaidCount} belum dibayar`;

    const q = txSearch.value.trim().toLowerCase();
    const f = txFilter.value;
    const filtered = state.transactions.filter((t) => {
      const matchQ =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.customer.toLowerCase().includes(q) ||
        t.cashier.toLowerCase().includes(q);
      const matchF = !f || t.paymentStatus === f || t.orderStatus === f;
      return matchQ && matchF;
    });

    document.getElementById('tx-count-sub').textContent = `${filtered.length} transaksi ditemukan`;
    const tbody = document.getElementById('tx-tbody');
    tbody.innerHTML =
      filtered.length > 0
        ? filtered.map((tx) => renderTransactionRow(tx, true)).join('')
        : `<tr><td colspan="9" class="empty-row">Tidak ada transaksi ditemukan.</td></tr>`;
  }

  function renderAll() {
    renderDashboard();
    renderIncomingOrders();
    renderPosCatalog();
    renderCart();
    renderTransactions();
  }

  // Cart Actions
  function addToCart(menuId) {
    const menu = state.menus.find((m) => m.id === menuId);
    if (!menu || menu.stock <= 0) return;

    const existing = state.cart.find((c) => c.menuId === menuId);
    if (existing) {
      if (existing.qty >= menu.stock) {
        showToast(`Stok ${menu.name} tersisa ${menu.stock} porsi.`);
        return;
      }
      existing.qty += 1;
    } else {
      state.cart.push({
        menuId: menu.id,
        name: menu.name,
        price: Number(menu.price),
        qty: 1,
      });
    }
    renderCart();
  }

  function updateCartQty(menuId, delta) {
    const idx = state.cart.findIndex((c) => c.menuId === menuId);
    if (idx === -1) return;
    const menu = state.menus.find((m) => m.id === menuId);
    const nextQty = state.cart[idx].qty + delta;

    if (nextQty <= 0) {
      state.cart.splice(idx, 1);
    } else if (menu && nextQty > menu.stock) {
      showToast(`Maksimal stok ${menu.name} adalah ${menu.stock} porsi.`);
      return;
    } else {
      state.cart[idx].qty = nextQty;
    }
    renderCart();
  }

  // Modals
  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalOverlay.classList.remove('hidden');
  }

  function closeModal() {
    modalOverlay.classList.add('hidden');
  }

  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  function openPaymentModal() {
    if (state.cart.length === 0) {
      showToast('Pilih minimal 1 menu terlebih dahulu.');
      return;
    }
    const customer = posCustomerInput.value.trim() || 'Pelanggan Umum';
    const note = posNoteInput.value.trim();
    const total = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    openModal(
      `Pembayaran #${state.nextOrderId}`,
      `
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">Pelanggan</span><strong>${escapeHtml(customer)}</strong></div>
        ${note ? `<div class="detail-row"><span class="detail-label">Catatan</span><span>${escapeHtml(note)}</span></div>` : ''}
        <div class="detail-row"><span class="detail-label">Total Pembayaran</span><strong style="font-size:1.05rem;">${escapeHtml(formatRupiah(total))}</strong></div>
      </div>

      <div class="detail-items-box">
        ${state.cart
          .map(
            (i) => `<div class="detail-item-line"><span>${escapeHtml(i.name)} &times; ${i.qty}</span><strong>${escapeHtml(formatRupiah(i.price * i.qty))}</strong></div>`
          )
          .join('')}
      </div>

      <form id="pay-modal-form">
        <label style="display:block;font-size:0.8rem;font-weight:600;margin-bottom:8px;">Metode Pembayaran</label>
        <div class="payment-methods-grid">
          <label class="pay-method-opt">
            <input type="radio" name="method" value="QRIS" checked />
            <span class="pay-method-box">QRIS</span>
          </label>
          <label class="pay-method-opt">
            <input type="radio" name="method" value="Tunai" />
            <span class="pay-method-box">Tunai</span>
          </label>
          <label class="pay-method-opt">
            <input type="radio" name="method" value="Transfer Bank" />
            <span class="pay-method-box">Transfer Bank</span>
          </label>
        </div>

        <div id="cash-calc-box" class="modal-field hidden" style="margin-bottom:14px;">
          <label for="cash-received">Uang Diterima (Rp)</label>
          <input type="number" id="cash-received" min="0" value="${total}" />
          <span id="cash-change-text" style="font-size:0.78rem;color:#1c7c48;font-weight:600;">Kembalian: Rp0</span>
        </div>

        <div class="detail-action-row">
          <button type="button" class="btn-outline" id="pay-later-btn">Simpan (Belum Bayar)</button>
          <button type="submit" class="btn-espresso">Konfirmasi Lunas</button>
        </div>
      </form>
      `
    );

    const form = document.getElementById('pay-modal-form');
    const cashBox = document.getElementById('cash-calc-box');
    const cashInput = document.getElementById('cash-received');
    const changeText = document.getElementById('cash-change-text');

    form.querySelectorAll('input[name="method"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        cashBox.classList.toggle('hidden', radio.value !== 'Tunai' || !radio.checked);
      });
    });

    cashInput.addEventListener('input', () => {
      const paid = Number(cashInput.value || 0);
      const diff = paid - total;
      changeText.textContent = diff >= 0 ? `Kembalian: ${formatRupiah(diff)}` : `Kurang: ${formatRupiah(Math.abs(diff))}`;
      changeText.style.color = diff >= 0 ? '#1c7c48' : '#b8323c';
    });

    async function submitOrder(paymentStatus) {
      const method = form.querySelector('input[name="method"]:checked')?.value || 'QRIS';
      const data = await api('/api/kasir/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer,
          note,
          method,
          paymentStatus,
          orderStatus: paymentStatus === 'Lunas' ? 'Selesai' : 'Diproses',
          items: state.cart.map((c) => ({ menuId: c.menuId, qty: c.qty })),
        }),
      });

      state.menus = data.menus;
      state.orders.unshift(data.order);
      state.transactions.unshift(data.transaction);
      state.nextOrderId = data.nextOrderId;
      state.cart = [];
      posCustomerInput.value = '';
      posNoteInput.value = '';
      closeModal();
      renderAll();
      showToast(`Pesanan ${data.order.id} (${paymentStatus}) berhasil disimpan.`);
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await submitOrder('Lunas');
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('pay-later-btn').addEventListener('click', async () => {
      try {
        await submitOrder('Belum Bayar');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function openOrderDetailModal(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;

    const itemsHtml = (order.items || [])
      .map(
        (i) =>
          `<div class="detail-item-line"><span>${escapeHtml(i.name)} &times; ${i.qty}</span><strong>${escapeHtml(
            formatRupiah(i.price * i.qty)
          )}</strong></div>`
      )
      .join('');

    openModal(
      `Detail Pesanan ${order.id}`,
      `
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">Pelanggan</span><strong>${escapeHtml(order.customer)}</strong></div>
        <div class="detail-row"><span class="detail-label">Waktu</span><span>${escapeHtml(formatDateTime(order.date, order.time))}</span></div>
        <div class="detail-row"><span class="detail-label">Status Pesanan</span><strong>${escapeHtml(order.status)}</strong></div>
        <div class="detail-row"><span class="detail-label">Metode Pembayaran</span><strong>${escapeHtml(order.method || 'Tunai')}</strong></div>
        <div class="detail-row"><span class="detail-label">Pembayaran</span><strong>${escapeHtml(order.paymentStatus)}</strong></div>
        ${order.note ? `<div class="detail-row"><span class="detail-label">Catatan</span><span>${escapeHtml(order.note)}</span></div>` : ''}
      </div>

      <div class="detail-items-box">
        ${itemsHtml || '<span style="color:#7b726b;">Tidak ada rincian item.</span>'}
        <div class="detail-item-line" style="border-top:1px dashed #ddd5c8;padding-top:8px;margin-top:4px;">
          <strong>Total</strong>
          <strong>${escapeHtml(formatRupiah(order.total))}</strong>
        </div>
      </div>

      <div class="detail-action-row">
        ${order.status === 'Menunggu' ? `<button type="button" class="btn-outline" id="ord-process-btn">Proses Pesanan</button>` : ''}
        ${order.status !== 'Selesai' ? `<button type="button" class="btn-espresso" id="ord-finish-btn">Tandai Selesai &amp; Lunas</button>` : ''}
      </div>
      `
    );

    const procBtn = document.getElementById('ord-process-btn');
    if (procBtn) {
      procBtn.addEventListener('click', async () => {
        const res = await api(`/api/kasir/orders/${order.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'Diproses' }),
        });
        const idx = state.orders.findIndex((o) => o.id === order.id);
        if (idx !== -1) state.orders[idx] = res.order;
        state.transactions = res.transactions;
        closeModal();
        renderAll();
        showToast(`Pesanan ${order.id} sedang diproses.`);
      });
    }

    const finBtn = document.getElementById('ord-finish-btn');
    if (finBtn) {
      finBtn.addEventListener('click', async () => {
        const res = await api(`/api/kasir/orders/${order.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'Selesai', paymentStatus: 'Lunas' }),
        });
        const idx = state.orders.findIndex((o) => o.id === order.id);
        if (idx !== -1) state.orders[idx] = res.order;
        state.transactions = res.transactions;
        closeModal();
        renderAll();
        showToast(`Pesanan ${order.id} ditandai selesai & lunas.`);
      });
    }
  }

  function openTxDetailModal(txId) {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx) return;

    const itemsHtml = (tx.items || [])
      .map(
        (i) =>
          `<div class="detail-item-line"><span>${escapeHtml(i.name)} &times; ${i.qty}</span><strong>${escapeHtml(
            formatRupiah(i.price * i.qty)
          )}</strong></div>`
      )
      .join('');

    openModal(
      `Detail Transaksi ${tx.id}`,
      `
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">Pelanggan</span><strong>${escapeHtml(tx.customer)}</strong></div>
        <div class="detail-row"><span class="detail-label">Kasir</span><span>${escapeHtml(tx.cashier)}</span></div>
        <div class="detail-row"><span class="detail-label">Waktu</span><span>${escapeHtml(formatDateTime(tx.date, tx.time))}</span></div>
        <div class="detail-row"><span class="detail-label">Metode</span><span>${escapeHtml(tx.method)}</span></div>
        <div class="detail-row"><span class="detail-label">Status</span><strong>${escapeHtml(tx.orderStatus)} • ${escapeHtml(tx.paymentStatus)}</strong></div>
      </div>

      <div class="detail-items-box">
        ${itemsHtml || '<span style="color:#7b726b;">Tidak ada rincian item.</span>'}
        <div class="detail-item-line" style="border-top:1px dashed #ddd5c8;padding-top:8px;margin-top:4px;">
          <strong>Total</strong>
          <strong>${escapeHtml(formatRupiah(tx.total))}</strong>
        </div>
      </div>

      <div class="detail-action-row">
        ${
          tx.paymentStatus !== 'Lunas'
            ? `<button type="button" class="btn-espresso" id="tx-mark-paid-btn">Tandai Lunas &amp; Selesai</button>`
            : `<button type="button" class="btn-outline" id="tx-close-ok">Tutup</button>`
        }
      </div>
      `
    );

    const paidBtn = document.getElementById('tx-mark-paid-btn');
    if (paidBtn) {
      paidBtn.addEventListener('click', async () => {
        await api(`/api/kasir/transactions/${tx.id}`, {
          method: 'PUT',
          body: JSON.stringify({ paymentStatus: 'Lunas', orderStatus: 'Selesai' }),
        });
        const overview = await api('/api/kasir/overview');
        state.orders = overview.orders;
        state.transactions = overview.transactions;
        closeModal();
        renderAll();
        showToast(`Transaksi ${tx.id} telah dilunasi.`);
      });
    }
    const okBtn = document.getElementById('tx-close-ok');
    if (okBtn) okBtn.addEventListener('click', closeModal);
  }

  // Event Listeners
  navItems.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
  });

  heroNewOrderBtn.addEventListener('click', () => switchView('pos'));
  dashSeeAllBtn.addEventListener('click', () => switchView('transactions'));
  txNewOrderBtn.addEventListener('click', () => switchView('pos'));

  incomingFilter.addEventListener('change', renderIncomingOrders);
  posSearch.addEventListener('input', renderPosCatalog);
  txSearch.addEventListener('input', renderTransactions);
  txFilter.addEventListener('change', renderTransactions);

  posCategoryPills.addEventListener('click', (e) => {
    const pill = e.target.closest('.cat-pill');
    if (!pill) return;
    state.posCategoryId = pill.getAttribute('data-cat') || '';
    renderPosCatalog();
  });

  posMenuGrid.addEventListener('click', (e) => {
    const addBtn = e.target.closest('.btn-add-item');
    if (addBtn && !addBtn.disabled) {
      addToCart(addBtn.getAttribute('data-id'));
    }
  });

  cartItemsEl.addEventListener('click', (e) => {
    const dec = e.target.closest('.qty-dec');
    if (dec) return updateCartQty(dec.getAttribute('data-id'), -1);

    const inc = e.target.closest('.qty-inc');
    if (inc) return updateCartQty(inc.getAttribute('data-id'), 1);

    const rem = e.target.closest('.cart-remove-btn');
    if (rem) {
      const id = rem.getAttribute('data-id');
      state.cart = state.cart.filter((c) => c.menuId !== id);
      renderCart();
    }
  });

  cartCancelBtn.addEventListener('click', () => {
    if (state.cart.length === 0 && !posCustomerInput.value && !posNoteInput.value) return;
    state.cart = [];
    posCustomerInput.value = '';
    posNoteInput.value = '';
    renderCart();
    showToast('Pesanan aktif dibatalkan.');
  });

  cartPayBtn.addEventListener('click', openPaymentModal);

  document.getElementById('incoming-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('.view-order-btn');
    if (btn) openOrderDetailModal(btn.getAttribute('data-id'));
  });

  document.getElementById('tx-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('.view-tx-btn');
    if (btn) openTxDetailModal(btn.getAttribute('data-id'));
  });

  mobileMenuBtn.addEventListener('click', () => {
    sidebar.classList.add('open');
    sidebarBackdrop.classList.remove('hidden');
  });
  sidebarBackdrop.addEventListener('click', closeMobileSidebar);

  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/';
  });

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

  async function init() {
    currentDateEl.textContent = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());

    try {
      const me = await api('/api/me');
      if (me.user.role !== 'Kasir' && me.user.role !== 'Admin') {
        window.location.href = '/dashboard.html';
        return;
      }
      state.currentUser = me.user;
      const initials = getInitials(me.user.name);
      sidebarAvatar.textContent = initials;
      topbarAvatar.textContent = initials;
      sidebarName.textContent = me.user.name;
      sidebarRole.textContent = me.user.role;

      const overview = await api('/api/kasir/overview');
      state.categories = overview.categories || [];
      state.menus = overview.menus || [];
      state.orders = overview.orders || [];
      state.transactions = overview.transactions || [];
      state.customers = overview.customers || [];
      state.nextOrderId = overview.nextOrderId || 'ORD-017';

      switchView('dashboard');
      renderAll();
    } catch {
      window.location.href = '/';
    }
  }

  init();
})();
