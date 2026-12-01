(() => {
  const state = {
    currentUser: null,
    activeView: 'dashboard',
    categories: [],
    menus: [],
    orders: [],
    nextOrderId: 'ORD-017',
    selectedCategoryId: '',
    cart: [], // [{ menuId, name, price, qty }]
    isSubmittingOrder: false,
  };

  const VIEW_META = {
    dashboard: {
      title: () => `Selamat datang, ${getFirstName(state.currentUser?.name || 'Pelanggan')}`,
      subtitle: 'Temukan menu favorit dan pantau pesanan Anda.',
    },
    menu: {
      title: () => 'Menu Kafe',
      subtitle: 'Pilih makanan dan minuman yang ingin Anda pesan.',
    },
    orders: {
      title: () => 'Pesanan Saya',
      subtitle: 'Lihat riwayat dan perkembangan pesanan yang telah Anda buat.',
    },
    profile: {
      title: () => 'Profil Saya',
      subtitle: 'Kelola informasi akun pelanggan Anda.',
    },
  };

  // DOM References
  const sidebar = document.getElementById('sidebar');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const navItems = document.querySelectorAll('.nav-item[data-view]');
  const viewSections = {
    dashboard: document.getElementById('view-dashboard'),
    menu: document.getElementById('view-menu'),
    orders: document.getElementById('view-orders'),
    profile: document.getElementById('view-profile'),
  };

  const pageTitle = document.getElementById('page-title');
  const pageSubtitle = document.getElementById('page-subtitle');
  const currentDateEl = document.getElementById('current-date');
  const sidebarAvatar = document.getElementById('sidebar-avatar');
  const topbarAvatar = document.getElementById('topbar-avatar');
  const sidebarName = document.getElementById('sidebar-name');
  const logoutBtn = document.getElementById('logout-btn');

  // Dashboard Elements
  const menuCountEl = document.getElementById('menu-count');
  const activeOrderIdEl = document.getElementById('active-order-id');
  const dashboardActiveOrder = document.getElementById('dashboard-active-order');
  const dashboardEmptyOrder = document.getElementById('dashboard-empty-order');
  const dashboardOrderStatus = document.getElementById('dashboard-order-status');
  const dashboardOrderNumber = document.getElementById('dashboard-order-number');
  const dashboardOrderTime = document.getElementById('dashboard-order-time');
  const dashboardOrderTotal = document.getElementById('dashboard-order-total');
  const dashboardOrderDetailBtn = document.getElementById('dashboard-order-detail');

  // Menu & Cart Elements
  const menuSearchInput = document.getElementById('menu-search');
  const categoryPillsEl = document.getElementById('category-pills');
  const menuGridEl = document.getElementById('menu-grid');
  const cartItemCountEl = document.getElementById('cart-item-count');
  const cartOrderBadgeEl = document.getElementById('cart-order-badge');
  const cartItemsEl = document.getElementById('cart-items');
  const cartSubtotalEl = document.getElementById('cart-subtotal');
  const cartTotalEl = document.getElementById('cart-total');
  const orderNoteInput = document.getElementById('order-note');
  const clearCartBtn = document.getElementById('clear-cart-btn');
  const submitOrderBtn = document.getElementById('submit-order-btn');

  // Orders Elements
  const ordersTotalEl = document.getElementById('orders-total');
  const ordersActiveEl = document.getElementById('orders-active');
  const ordersListEl = document.getElementById('orders-list');
  const ordersEmptyEl = document.getElementById('orders-empty');

  // Profile Elements
  const profileForm = document.getElementById('profile-form');
  const profileAvatarEl = document.getElementById('profile-avatar');
  const profileDisplayNameEl = document.getElementById('profile-display-name');
  const profileNameInput = document.getElementById('profile-name');
  const profileUsernameInput = document.getElementById('profile-username');
  const profilePhoneInput = document.getElementById('profile-phone');
  const profileEmailInput = document.getElementById('profile-email');
  const profileCreatedEl = document.getElementById('profile-created');
  const profileSaveBtn = document.getElementById('profile-save-btn');

  // Modal, Toast & Help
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
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return `${dateStr} ${timeStr || ''}`.trim();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
    return `${Number(parts[2])} ${months[mIdx]} ${parts[0]}, ${timeStr || ''}`.trim();
  }

  function formatFullDate(isoStr) {
    if (!isoStr) return '-';
    const date = new Date(isoStr);
    if (Number.isNaN(date.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }

  function getFirstName(fullName) {
    return String(fullName || 'Pelanggan').trim().split(/\s+/)[0] || 'Pelanggan';
  }

  function getInitials(fullName) {
    const words = String(fullName || 'KR').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'KR';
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

  function getVisualThemeClass(categoryId) {
    if (categoryId === 'cat_nonkopi') return 'menu-visual-nonkopi';
    if (categoryId === 'cat_makanan') return 'menu-visual-makanan';
    if (categoryId === 'cat_camilan') return 'menu-visual-cemilan';
    return '';
  }

  function getFallbackIllustration(categoryId) {
    if (categoryId === 'cat_makanan') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 34h36a18 18 0 0 1-36 0Z" />
        <path d="M22 50h20" />
        <path d="M24 20c0-3 2-5 2-8M32 19c0-3 2-5 2-8M40 20c0-3 2-5 2-8" />
      </svg>`;
    }
    if (categoryId === 'cat_camilan') {
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M16 26a8 8 0 0 1 6-13h20a8 8 0 0 1 6 13v20a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V26Z" />
        <path d="M24 30h16M24 37h12" />
      </svg>`;
    }
    return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16 24h26v14a11 11 0 0 1-11 11h-4a11 11 0 0 1-11-11V24Z" />
      <path d="M42 27h4a5 5 0 0 1 0 10h-4" />
      <path d="M22 14v4M29 12v6M36 14v4" />
    </svg>`;
  }

  function getStatusBadgeClass(status) {
    if (status === 'Selesai') return 'completed';
    if (status === 'Dibatalkan') return 'cancelled';
    return '';
  }

  function closeMobileSidebar() {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.add('hidden');
  }

  function updateHeaderMeta(viewName) {
    const meta = VIEW_META[viewName];
    if (!meta) return;
    pageTitle.textContent = meta.title();
    pageSubtitle.textContent = meta.subtitle;
  }

  function switchView(viewName, refresh = true) {
    if (!viewSections[viewName]) return;
    state.activeView = viewName;

    navItems.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
    });
    Object.entries(viewSections).forEach(([key, sec]) => {
      sec.classList.toggle('hidden', key !== viewName);
    });

    updateHeaderMeta(viewName);
    closeMobileSidebar();

    if (refresh && (viewName === 'dashboard' || viewName === 'menu' || viewName === 'orders')) {
      refreshOverview();
    }
  }

  function renderUserInfo() {
    const user = state.currentUser;
    if (!user) return;
    const initials = getInitials(user.name);
    sidebarAvatar.textContent = initials;
    topbarAvatar.textContent = initials;
    sidebarName.textContent = user.name || 'Pelanggan';
    profileAvatarEl.textContent = initials;
    profileDisplayNameEl.textContent = user.name || 'Pelanggan';
    updateHeaderMeta(state.activeView);
  }

  function renderDashboard() {
    const availableCount = state.menus.filter((m) => Number(m.stock) > 0).length;
    menuCountEl.textContent = `${availableCount} pilihan`;

    const activeOrders = state.orders.filter((o) => o.status !== 'Selesai' && o.status !== 'Dibatalkan');
    const latestActive = activeOrders[0] || null;

    if (!latestActive) {
      activeOrderIdEl.textContent = 'Belum ada';
      dashboardActiveOrder.classList.add('hidden');
      dashboardEmptyOrder.classList.remove('hidden');
      dashboardOrderDetailBtn.removeAttribute('data-id');
      return;
    }

    activeOrderIdEl.textContent = latestActive.id;
    dashboardEmptyOrder.classList.add('hidden');
    dashboardActiveOrder.classList.remove('hidden');

    dashboardOrderStatus.className = `status-badge ${getStatusBadgeClass(latestActive.status)}`.trim();
    dashboardOrderStatus.innerHTML = `<i class="pill-dot"></i>${escapeHtml(latestActive.status)}`;
    dashboardOrderNumber.textContent = latestActive.id;
    dashboardOrderTime.textContent = formatDateTime(latestActive.date, latestActive.time);
    dashboardOrderTotal.textContent = formatRupiah(latestActive.total);
    dashboardOrderDetailBtn.setAttribute('data-id', latestActive.id);
  }

  function renderMenuCatalog() {
    const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));

    categoryPillsEl.innerHTML =
      `<button type="button" class="cat-pill ${state.selectedCategoryId === '' ? 'active' : ''}" data-cat="">Semua</button>` +
      state.categories
        .map(
          (c) =>
            `<button type="button" class="cat-pill ${
              state.selectedCategoryId === c.id ? 'active' : ''
            }" data-cat="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`
        )
        .join('');

    const q = menuSearchInput.value.trim().toLowerCase();
    const filtered = state.menus.filter((m) => {
      const matchName = !q || m.name.toLowerCase().includes(q);
      const matchCat = !state.selectedCategoryId || m.categoryId === state.selectedCategoryId;
      return matchName && matchCat;
    });

    if (filtered.length === 0) {
      menuGridEl.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Menu tidak ditemukan.</div>`;
      return;
    }

    menuGridEl.innerHTML = filtered
      .map((m) => {
        const soldOut = Number(m.stock) <= 0;
        const themeClass = getVisualThemeClass(m.categoryId);
        const visualHtml = m.image
          ? `<img class="customer-menu-img" src="${escapeHtml(m.image)}" alt="${escapeHtml(m.name)}" loading="lazy" />`
          : getFallbackIllustration(m.categoryId);

        return `
          <article class="customer-menu-card ${soldOut ? 'out-of-stock' : ''}">
            <div class="customer-menu-visual ${themeClass}">
              ${visualHtml}
              ${soldOut ? `<span class="sold-out-badge">HABIS</span>` : ''}
            </div>
            <div class="customer-menu-body">
              <span class="customer-menu-cat">${escapeHtml(catMap[m.categoryId] || 'Menu')}</span>
              <h3 class="customer-menu-name">${escapeHtml(m.name)}</h3>
              <div class="customer-menu-price">${escapeHtml(formatRupiah(m.price))}</div>
              <button
                type="button"
                class="btn-add-item"
                data-id="${escapeHtml(m.id)}"
                ${soldOut ? 'disabled' : ''}
              >
                + Tambah
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function syncCartWithMenus() {
    // Adjust cart quantities if stocks changed while user browsed
    state.cart = state.cart
      .map((item) => {
        const menu = state.menus.find((m) => m.id === item.menuId);
        if (!menu || Number(menu.stock) <= 0) return null;
        return {
          ...item,
          name: menu.name,
          price: Number(menu.price),
          qty: Math.min(item.qty, Number(menu.stock)),
        };
      })
      .filter(Boolean);
  }

  function renderCart() {
    cartOrderBadgeEl.textContent = `#${state.nextOrderId}`;
    const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    cartItemCountEl.textContent = `${totalQty} item dipilih`;
    cartSubtotalEl.textContent = formatRupiah(totalAmount);
    cartTotalEl.textContent = formatRupiah(totalAmount);
    submitOrderBtn.disabled = state.cart.length === 0 || state.isSubmittingOrder;

    if (state.cart.length === 0) {
      cartItemsEl.innerHTML = `<div class="cart-empty">Belum ada menu dipilih.<br />Klik <strong>+ Tambah</strong> pada menu di sebelah kiri.</div>`;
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

  function renderOrders() {
    const activeCount = state.orders.filter((o) => o.status !== 'Selesai' && o.status !== 'Dibatalkan').length;
    ordersTotalEl.textContent = state.orders.length;
    ordersActiveEl.textContent = activeCount;

    if (state.orders.length === 0) {
      ordersListEl.innerHTML = '';
      ordersEmptyEl.classList.remove('hidden');
      return;
    }

    ordersEmptyEl.classList.add('hidden');
    ordersListEl.innerHTML = state.orders
      .map((order) => {
        const items = order.items || [];
        const totalItems = items.reduce((sum, i) => sum + Number(i.qty || 0), 0);
        const itemsSummary = items.map((i) => `${i.qty}&times; ${escapeHtml(i.name)}`).join(' &middot; ');
        const statusClass = getStatusBadgeClass(order.status);

        return `
          <article class="customer-order-card">
            <div class="customer-order-top">
              <div>
                <div class="customer-order-id">${escapeHtml(order.id)}</div>
                <div class="customer-order-date">${escapeHtml(formatDateTime(order.date, order.time))}</div>
              </div>
              <span class="status-badge ${statusClass}"><i class="pill-dot"></i>${escapeHtml(order.status)}</span>
            </div>
            <div class="order-items-summary">${itemsSummary || '-'}</div>
            <div class="customer-order-bottom">
              <div class="customer-order-total">
                <small>${totalItems} item${order.method ? ` &middot; ${escapeHtml(order.method)}` : ''}</small>
                <strong>${escapeHtml(formatRupiah(order.total))}</strong>
              </div>
              <button type="button" class="btn-outline view-order-btn" data-id="${escapeHtml(order.id)}">Lihat Detail</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderProfileForm() {
    const user = state.currentUser;
    if (!user) return;
    profileNameInput.value = user.name || '';
    profileUsernameInput.value = user.username || '';
    profilePhoneInput.value = user.phone || '';
    profileEmailInput.value = user.email || '';
    profileCreatedEl.textContent = formatFullDate(user.createdAt);
  }

  function renderAll(includeProfileInputs = false) {
    renderUserInfo();
    renderDashboard();
    renderMenuCatalog();
    renderCart();
    renderOrders();
    if (includeProfileInputs) {
      renderProfileForm();
    }
  }

  // Cart Actions
  function addToCart(menuId) {
    const menu = state.menus.find((m) => m.id === menuId);
    if (!menu || Number(menu.stock) <= 0) return;

    const existing = state.cart.find((c) => c.menuId === menuId);
    if (existing) {
      if (existing.qty >= Number(menu.stock)) {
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
    } else if (menu && nextQty > Number(menu.stock)) {
      showToast(`Maksimal stok ${menu.name} adalah ${menu.stock} porsi.`);
      return;
    } else {
      state.cart[idx].qty = nextQty;
    }
    renderCart();
  }

  function getSelectedPaymentMethod() {
    const checked = document.querySelector('input[name="paymentMethod"]:checked');
    return checked ? checked.value : 'QRIS';
  }

  function resetPaymentMethod() {
    const defaultRadio = document.querySelector('input[name="paymentMethod"][value="QRIS"]');
    if (defaultRadio) defaultRadio.checked = true;
  }

  async function submitOrder() {
    if (state.cart.length === 0 || state.isSubmittingOrder) return;

    state.isSubmittingOrder = true;
    submitOrderBtn.disabled = true;
    submitOrderBtn.textContent = 'Mengirim...';

    try {
      const data = await api('/api/pelanggan/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: state.cart.map((item) => ({ menuId: item.menuId, qty: item.qty })),
          note: orderNoteInput.value.trim(),
          method: getSelectedPaymentMethod(),
        }),
      });

      state.menus = data.menus || state.menus;
      if (data.order) {
        state.orders.unshift(data.order);
      }
      state.nextOrderId = data.nextOrderId || state.nextOrderId;
      state.cart = [];
      orderNoteInput.value = '';
      resetPaymentMethod();
      renderAll();
      showToast(`Pesanan ${data.order?.id || ''} berhasil dikirim!`);
      switchView('orders', false);
    } catch (err) {
      showToast(err.message || 'Gagal mengirim pesanan.');
      await refreshOverview();
    } finally {
      state.isSubmittingOrder = false;
      submitOrderBtn.textContent = 'Kirim Pesanan \u2192';
      renderCart();
    }
  }

  // Modal Detail Pesanan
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

    modalTitle.textContent = `Detail Pesanan ${order.id}`;
    modalBody.innerHTML = `
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">Nomor Pesanan</span><strong>${escapeHtml(order.id)}</strong></div>
        <div class="detail-row"><span class="detail-label">Waktu Pemesanan</span><span>${escapeHtml(formatDateTime(order.date, order.time))}</span></div>
        <div class="detail-row"><span class="detail-label">Status Pesanan</span><strong>${escapeHtml(order.status)}</strong></div>
        <div class="detail-row"><span class="detail-label">Metode Pembayaran</span><strong>${escapeHtml(order.method || '-')}</strong></div>
        <div class="detail-row"><span class="detail-label">Pembayaran</span><strong>${escapeHtml(order.paymentStatus || 'Belum Bayar')}</strong></div>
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
        <button type="button" class="btn-outline" id="modal-ok-btn">Tutup</button>
      </div>
    `;
    modalOverlay.classList.remove('hidden');

    const okBtn = document.getElementById('modal-ok-btn');
    if (okBtn) okBtn.addEventListener('click', closeModal);
  }

  function closeModal() {
    modalOverlay.classList.add('hidden');
  }

  async function refreshOverview(includeProfileInputs = false) {
    try {
      const overview = await api('/api/pelanggan/overview');
      state.currentUser = overview.user || state.currentUser;
      state.categories = overview.categories || [];
      state.menus = overview.menus || [];
      state.orders = overview.orders || [];
      state.nextOrderId = overview.nextOrderId || state.nextOrderId;
      syncCartWithMenus();
      renderAll(includeProfileInputs);
    } catch {
      // Redirect on 401/403 already handled in api()
    }
  }

  // Event Listeners
  navItems.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
  });

  document.addEventListener('click', (e) => {
    const goBtn = e.target.closest('[data-go]');
    if (goBtn) {
      switchView(goBtn.getAttribute('data-go'));
    }
  });

  menuSearchInput.addEventListener('input', renderMenuCatalog);

  categoryPillsEl.addEventListener('click', (e) => {
    const pill = e.target.closest('.cat-pill');
    if (!pill) return;
    state.selectedCategoryId = pill.getAttribute('data-cat') || '';
    renderMenuCatalog();
  });

  menuGridEl.addEventListener('click', (e) => {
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

  clearCartBtn.addEventListener('click', () => {
    if (state.cart.length === 0 && !orderNoteInput.value.trim()) return;
    state.cart = [];
    orderNoteInput.value = '';
    resetPaymentMethod();
    renderCart();
    showToast('Pesanan dibatalkan.');
  });

  submitOrderBtn.addEventListener('click', submitOrder);

  dashboardOrderDetailBtn.addEventListener('click', () => {
    const id = dashboardOrderDetailBtn.getAttribute('data-id');
    if (id) openOrderDetailModal(id);
  });

  ordersListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.view-order-btn');
    if (btn) openOrderDetailModal(btn.getAttribute('data-id'));
  });

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = profileNameInput.value.trim();
    const phone = profilePhoneInput.value.trim();
    const email = profileEmailInput.value.trim();

    if (name.length < 2) {
      showToast('Nama lengkap minimal 2 karakter.');
      profileNameInput.focus();
      return;
    }

    profileSaveBtn.disabled = true;
    profileSaveBtn.textContent = 'Menyimpan...';

    try {
      const res = await api('/api/pelanggan/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, phone, email }),
      });
      state.currentUser = res.user;
      renderAll(true);
      showToast(res.message || 'Profil berhasil diperbarui.');
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui profil.');
    } finally {
      profileSaveBtn.disabled = false;
      profileSaveBtn.textContent = 'Simpan Perubahan';
    }
  });

  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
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

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.currentUser && state.activeView !== 'profile') {
      refreshOverview();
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
      const overview = await api('/api/pelanggan/overview');
      state.currentUser = overview.user;
      state.categories = overview.categories || [];
      state.menus = overview.menus || [];
      state.orders = overview.orders || [];
      state.nextOrderId = overview.nextOrderId || 'ORD-017';

      switchView('dashboard', false);
      renderAll(true);
    } catch {
      window.location.href = '/';
    }
  }

  init();
})();
