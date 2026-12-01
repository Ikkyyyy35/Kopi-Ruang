const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./lib/store');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'kopi_ruang_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const ALLOWED_ROLES = ['Pelanggan', 'Kasir', 'Admin'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash).split(':');
  if (!salt || !key) return false;
  const keyBuffer = Buffer.from(key, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

function createSessionToken(user) {
  const payload = {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySessionToken(token) {
  if (!token || !token.includes('.')) return null;
  const [encoded, signature] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = value;
  }
  return cookies;
}

function getSessionFromReq(req) {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Format JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    phone: user.phone || '',
    email: user.email || '',
    active: user.active !== false,
    createdAt: user.createdAt,
  };
}

function requireAdmin(req, res) {
  const session = getSessionFromReq(req);
  if (!session) {
    sendJson(res, 401, { ok: false, message: 'Sesi berakhir. Silakan login kembali.' });
    return null;
  }
  if (session.role !== 'Admin') {
    sendJson(res, 403, { ok: false, message: 'Akses ditolak. Khusus Administrator.' });
    return null;
  }
  return session;
}

function requireKasir(req, res) {
  const session = getSessionFromReq(req);
  if (!session) {
    sendJson(res, 401, { ok: false, message: 'Sesi berakhir. Silakan login kembali.' });
    return null;
  }
  if (session.role !== 'Kasir' && session.role !== 'Admin') {
    sendJson(res, 403, { ok: false, message: 'Akses ditolak. Khusus Kasir atau Admin.' });
    return null;
  }
  return session;
}

function requirePelanggan(req, res) {
  const session = getSessionFromReq(req);
  if (!session) {
    sendJson(res, 401, { ok: false, message: 'Sesi berakhir. Silakan login kembali.' });
    return null;
  }
  return session;
}

async function handleAuthApi(req, res, pathname) {
  if (req.method === 'POST' && pathname === '/api/login') {
    try {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!username || !password) {
        return sendJson(res, 400, { ok: false, message: 'Username dan password wajib diisi.' });
      }

      const users = store.readUsers();
      const user = users.find((u) => u.username.toLowerCase() === username);

      if (!user || !verifyPassword(password, user.passwordHash)) {
        return sendJson(res, 401, { ok: false, message: 'Username atau password salah.' });
      }

      if (user.active === false) {
        return sendJson(res, 403, { ok: false, message: 'Akun Anda sedang dinonaktifkan.' });
      }

      const token = createSessionToken(user);
      const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;

      return sendJson(
        res,
        200,
        {
          ok: true,
          message: `Selamat datang kembali, ${user.name}!`,
          user: sanitizeUser(user),
        },
        { 'Set-Cookie': cookie }
      );
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message || 'Gagal memproses login.' });
    }
  }

  if (req.method === 'POST' && pathname === '/api/register') {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const username = String(body.username || '').trim().toLowerCase();
      const role = ALLOWED_ROLES.includes(body.role) ? body.role : 'Pelanggan';
      const password = String(body.password || '');
      const confirmPassword = String(body.confirmPassword || '');

      if (name.length < 2) {
        return sendJson(res, 400, { ok: false, message: 'Nama lengkap minimal 2 karakter.' });
      }
      if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
        return sendJson(res, 400, {
          ok: false,
          message: 'Username harus 3-24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
        });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { ok: false, message: 'Password minimal 6 karakter.' });
      }
      if (password !== confirmPassword) {
        return sendJson(res, 400, { ok: false, message: 'Konfirmasi password tidak cocok.' });
      }

      const users = store.readUsers();
      if (users.some((u) => u.username.toLowerCase() === username)) {
        return sendJson(res, 409, {
          ok: false,
          message: 'Username sudah terdaftar. Silakan gunakan username lain.',
        });
      }

      const newUser = {
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        name,
        username,
        role,
        active: true,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };

      users.push(newUser);
      store.writeUsers(users);

      return sendJson(res, 201, {
        ok: true,
        message: `Akun @${newUser.username} (${newUser.role}) berhasil dibuat! Silakan masuk dengan akun Anda.`,
        user: sanitizeUser(newUser),
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message || 'Gagal mendaftar.' });
    }
  }

  if (req.method === 'GET' && pathname === '/api/me') {
    const session = getSessionFromReq(req);
    if (!session) {
      return sendJson(res, 401, { ok: false, message: 'Belum login.' });
    }
    return sendJson(res, 200, {
      ok: true,
      user: {
        id: session.id,
        name: session.name,
        username: session.username,
        role: session.role,
      },
    });
  }

  if (req.method === 'POST' && pathname === '/api/logout') {
    return sendJson(
      res,
      200,
      { ok: true, message: 'Berhasil keluar dari sistem.' },
      { 'Set-Cookie': `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0` }
    );
  }

  return null;
}

async function handleAdminApi(req, res, reqUrl) {
  const session = requireAdmin(req, res);
  if (!session) return;

  const pathname = reqUrl.pathname;

  // Overview payload for fast Admin console hydration
  if (req.method === 'GET' && pathname === '/api/admin/overview') {
    const menus = store.readMenus();
    const categories = store.readCategories();
    const users = store.readUsers().map(sanitizeUser);
    const transactions = store.readTransactions();
    const today = store.getTodayIso();

    const todayTx = transactions.filter((t) => t.date === today);
    const paidToday = todayTx.filter((t) => t.paymentStatus === 'Lunas');
    const revenueToday = paidToday.reduce((sum, t) => sum + Number(t.total || 0), 0);

    return sendJson(res, 200, {
      ok: true,
      stats: {
        totalMenus: menus.length,
        availableMenus: menus.filter((m) => Number(m.stock) > 0).length,
        ordersToday: todayTx.length,
        processingToday: todayTx.filter((t) => t.orderStatus !== 'Selesai').length,
        transactionsToday: todayTx.length,
        unpaidToday: todayTx.filter((t) => t.paymentStatus !== 'Lunas').length,
        revenueToday,
        paidCountToday: paidToday.length,
      },
      categories,
      menus,
      users,
      transactions,
    });
  }

  // MENUS CRUD
  if (pathname === '/api/admin/menus' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, menus: store.readMenus() });
  }

  if (pathname === '/api/admin/menus' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const categoryId = String(body.categoryId || '').trim();
      const price = Number(body.price);
      const stock = Number(body.stock);

      if (name.length < 2) {
        return sendJson(res, 400, { ok: false, message: 'Nama menu minimal 2 karakter.' });
      }
      const categories = store.readCategories();
      if (!categories.some((c) => c.id === categoryId)) {
        return sendJson(res, 400, { ok: false, message: 'Kategori tidak valid.' });
      }
      if (!Number.isFinite(price) || price < 0) {
        return sendJson(res, 400, { ok: false, message: 'Harga harus berupa angka positif.' });
      }
      if (!Number.isFinite(stock) || stock < 0) {
        return sendJson(res, 400, { ok: false, message: 'Stok harus 0 atau lebih.' });
      }

      const defaultImageByCat = {
        cat_kopi: '/images/menu/cafe-latte.svg',
        cat_nonkopi: '/images/menu/es-teh.svg',
        cat_makanan: '/images/menu/nasi-goreng.svg',
        cat_camilan: '/images/menu/roti-bakar.svg',
      };

      const menus = store.readMenus();
      const newMenu = {
        id: `mnu_${crypto.randomBytes(4).toString('hex')}`,
        name,
        categoryId,
        price: Math.round(price),
        stock: Math.round(stock),
        image: defaultImageByCat[categoryId] || '/images/menu/espresso.svg',
      };
      menus.unshift(newMenu);
      store.writeMenus(menus);
      return sendJson(res, 201, { ok: true, menu: newMenu });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message });
    }
  }

  const menuMatch = pathname.match(/^\/api\/admin\/menus\/([^/]+)$/);
  if (menuMatch) {
    const id = menuMatch[1];
    const menus = store.readMenus();
    const idx = menus.findIndex((m) => m.id === id);
    if (idx === -1) {
      return sendJson(res, 404, { ok: false, message: 'Menu tidak ditemukan.' });
    }

    if (req.method === 'PUT') {
      try {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const categoryId = String(body.categoryId || '').trim();
        const price = Number(body.price);
        const stock = Number(body.stock);

        if (name.length < 2) {
          return sendJson(res, 400, { ok: false, message: 'Nama menu minimal 2 karakter.' });
        }
        if (!store.readCategories().some((c) => c.id === categoryId)) {
          return sendJson(res, 400, { ok: false, message: 'Kategori tidak valid.' });
        }
        if (!Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
          return sendJson(res, 400, { ok: false, message: 'Harga dan stok tidak valid.' });
        }

        menus[idx] = {
          ...menus[idx],
          name,
          categoryId,
          price: Math.round(price),
          stock: Math.round(stock),
        };
        store.writeMenus(menus);
        return sendJson(res, 200, { ok: true, menu: menus[idx] });
      } catch (err) {
        return sendJson(res, 400, { ok: false, message: err.message });
      }
    }

    if (req.method === 'DELETE') {
      menus.splice(idx, 1);
      store.writeMenus(menus);
      return sendJson(res, 200, { ok: true });
    }
  }

  // CATEGORIES CRUD
  if (pathname === '/api/admin/categories' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, categories: store.readCategories() });
  }

  if (pathname === '/api/admin/categories' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const description = String(body.description || '').trim();

      if (name.length < 2) {
        return sendJson(res, 400, { ok: false, message: 'Nama kategori minimal 2 karakter.' });
      }

      const categories = store.readCategories();
      if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        return sendJson(res, 409, { ok: false, message: 'Nama kategori sudah ada.' });
      }

      const newCat = {
        id: `cat_${crypto.randomBytes(4).toString('hex')}`,
        name,
        description: description || 'Kategori menu Kopi Ruang.',
      };
      categories.push(newCat);
      store.writeCategories(categories);
      return sendJson(res, 201, { ok: true, category: newCat });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message });
    }
  }

  const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
  if (catMatch) {
    const id = catMatch[1];
    const categories = store.readCategories();
    const idx = categories.findIndex((c) => c.id === id);
    if (idx === -1) {
      return sendJson(res, 404, { ok: false, message: 'Kategori tidak ditemukan.' });
    }

    if (req.method === 'PUT') {
      try {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const description = String(body.description || '').trim();

        if (name.length < 2) {
          return sendJson(res, 400, { ok: false, message: 'Nama kategori minimal 2 karakter.' });
        }
        if (categories.some((c, i) => i !== idx && c.name.toLowerCase() === name.toLowerCase())) {
          return sendJson(res, 409, { ok: false, message: 'Nama kategori sudah digunakan.' });
        }

        categories[idx] = {
          ...categories[idx],
          name,
          description: description || categories[idx].description,
        };
        store.writeCategories(categories);
        return sendJson(res, 200, { ok: true, category: categories[idx] });
      } catch (err) {
        return sendJson(res, 400, { ok: false, message: err.message });
      }
    }

    if (req.method === 'DELETE') {
      const usedMenus = store.readMenus().filter((m) => m.categoryId === id);
      if (usedMenus.length > 0) {
        return sendJson(res, 409, {
          ok: false,
          message: `Kategori masih dipakai oleh ${usedMenus.length} menu. Pindahkan atau hapus menu tersebut terlebih dahulu.`,
        });
      }
      categories.splice(idx, 1);
      store.writeCategories(categories);
      return sendJson(res, 200, { ok: true });
    }
  }

  // USERS CRUD
  if (pathname === '/api/admin/users' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, users: store.readUsers().map(sanitizeUser) });
  }

  if (pathname === '/api/admin/users' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const username = String(body.username || '').trim().toLowerCase();
      const role = ALLOWED_ROLES.includes(body.role) ? body.role : 'Pelanggan';
      const active = body.active !== false;
      const password = String(body.password || '');

      if (name.length < 2) {
        return sendJson(res, 400, { ok: false, message: 'Nama lengkap minimal 2 karakter.' });
      }
      if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
        return sendJson(res, 400, {
          ok: false,
          message: 'Username harus 3-24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
        });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { ok: false, message: 'Password minimal 6 karakter.' });
      }

      const users = store.readUsers();
      if (users.some((u) => u.username.toLowerCase() === username)) {
        return sendJson(res, 409, { ok: false, message: 'Username sudah digunakan.' });
      }

      const newUser = {
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        name,
        username,
        role,
        active,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      users.push(newUser);
      store.writeUsers(users);
      return sendJson(res, 201, { ok: true, user: sanitizeUser(newUser) });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message });
    }
  }

  const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (userMatch) {
    const id = userMatch[1];
    const users = store.readUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) {
      return sendJson(res, 404, { ok: false, message: 'Pengguna tidak ditemukan.' });
    }

    if (req.method === 'PUT') {
      try {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const role = ALLOWED_ROLES.includes(body.role) ? body.role : users[idx].role;
        const active = typeof body.active === 'boolean' ? body.active : users[idx].active !== false;
        const password = String(body.password || '');

        if (name.length < 2) {
          return sendJson(res, 400, { ok: false, message: 'Nama lengkap minimal 2 karakter.' });
        }
        if (id === session.id && !active) {
          return sendJson(res, 400, { ok: false, message: 'Anda tidak dapat menonaktifkan akun sendiri.' });
        }

        const updated = {
          ...users[idx],
          name,
          role,
          active,
        };
        if (password) {
          if (password.length < 6) {
            return sendJson(res, 400, { ok: false, message: 'Password baru minimal 6 karakter.' });
          }
          updated.passwordHash = hashPassword(password);
        }

        users[idx] = updated;
        store.writeUsers(users);
        return sendJson(res, 200, { ok: true, user: sanitizeUser(updated) });
      } catch (err) {
        return sendJson(res, 400, { ok: false, message: err.message });
      }
    }

    if (req.method === 'DELETE') {
      if (id === session.id) {
        return sendJson(res, 400, { ok: false, message: 'Anda tidak dapat menghapus akun yang sedang digunakan.' });
      }
      users.splice(idx, 1);
      store.writeUsers(users);
      return sendJson(res, 200, { ok: true });
    }
  }

  // TRANSACTIONS / REPORTS
  if (pathname === '/api/admin/transactions' && req.method === 'GET') {
    const start = reqUrl.searchParams.get('start') || '';
    const end = reqUrl.searchParams.get('end') || '';
    const query = (reqUrl.searchParams.get('q') || '').trim().toLowerCase();

    let list = store.readTransactions();
    if (start) list = list.filter((t) => t.date >= start);
    if (end) list = list.filter((t) => t.date <= end);
    if (query) {
      list = list.filter(
        (t) =>
          t.id.toLowerCase().includes(query) ||
          t.customer.toLowerCase().includes(query) ||
          t.cashier.toLowerCase().includes(query)
      );
    }
    return sendJson(res, 200, { ok: true, transactions: list });
  }

  return sendJson(res, 404, { ok: false, message: 'Endpoint admin tidak ditemukan.' });
}

function formatNowTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function generateNextOrderId(orders, transactions) {
  const allIds = [
    ...orders.map((o) => o.id),
    ...transactions.map((t) => t.orderId).filter(Boolean),
  ];
  let maxNum = 15;
  for (const id of allIds) {
    const m = String(id).match(/^ORD-(\d+)$/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `ORD-${String(maxNum + 1).padStart(3, '0')}`;
}

function generateNextTxId(transactions, dateStr) {
  const compact = dateStr.slice(2).replace(/-/g, '');
  let maxSeq = 0;
  for (const tx of transactions) {
    const m = String(tx.id).match(new RegExp(`^TRX-${compact}-(\\d+)$`));
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  return `TRX-${compact}-${String(maxSeq + 1).padStart(3, '0')}`;
}

async function handleKasirApi(req, res, reqUrl) {
  const session = requireKasir(req, res);
  if (!session) return;

  const pathname = reqUrl.pathname;

  if (req.method === 'GET' && pathname === '/api/kasir/overview') {
    const categories = store.readCategories();
    const menus = store.readMenus();
    const orders = store.readOrders();
    const transactions = store.readTransactions();
    const customers = store
      .readUsers()
      .filter((u) => u.role === 'Pelanggan' && u.active !== false)
      .map((u) => ({ id: u.id, name: u.name, username: u.username }));

    return sendJson(res, 200, {
      ok: true,
      categories,
      menus,
      orders,
      transactions,
      customers,
      nextOrderId: generateNextOrderId(orders, transactions),
    });
  }

  // Create new POS order + transaction
  if (req.method === 'POST' && pathname === '/api/kasir/orders') {
    try {
      const body = await readJsonBody(req);
      const customer = String(body.customer || '').trim() || 'Pelanggan Umum';
      const note = String(body.note || '').trim();
      const allowedMethods = ['QRIS', 'Tunai', 'Transfer Bank'];
      const method = allowedMethods.includes(body.method) ? body.method : 'Tunai';
      const paymentStatus = body.paymentStatus === 'Belum Bayar' ? 'Belum Bayar' : 'Lunas';
      const orderStatus = body.orderStatus === 'Selesai' ? 'Selesai' : paymentStatus === 'Lunas' ? 'Selesai' : 'Diproses';
      const reqItems = Array.isArray(body.items) ? body.items : [];

      if (reqItems.length === 0) {
        return sendJson(res, 400, { ok: false, message: 'Pilih minimal 1 menu untuk membuat pesanan.' });
      }

      const menus = store.readMenus();
      const lineItems = [];
      let total = 0;

      for (const reqItem of reqItems) {
        const qty = Math.floor(Number(reqItem.qty));
        const menu = menus.find((m) => m.id === reqItem.menuId);
        if (!menu || !Number.isFinite(qty) || qty <= 0) {
          return sendJson(res, 400, { ok: false, message: 'Item pesanan tidak valid.' });
        }
        if (menu.stock < qty) {
          return sendJson(res, 409, {
            ok: false,
            message: `Stok ${menu.name} tidak mencukupi (sisa ${menu.stock} porsi).`,
          });
        }
        lineItems.push({
          menuId: menu.id,
          name: menu.name,
          price: Number(menu.price),
          qty,
        });
        total += Number(menu.price) * qty;
      }

      // Deduct stocks
      for (const line of lineItems) {
        const menu = menus.find((m) => m.id === line.menuId);
        menu.stock -= line.qty;
      }
      store.writeMenus(menus);

      const orders = store.readOrders();
      const transactions = store.readTransactions();
      const today = store.getTodayIso();
      const time = formatNowTime();
      const orderId = generateNextOrderId(orders, transactions);
      const txId = generateNextTxId(transactions, today);

      const newOrder = {
        id: orderId,
        date: today,
        time,
        customer,
        source: 'Kasir',
        note,
        status: orderStatus,
        paymentStatus,
        total,
        items: lineItems,
      };
      orders.unshift(newOrder);
      store.writeOrders(orders);

      const newTx = {
        id: txId,
        orderId,
        date: today,
        time,
        customer,
        cashier: session.name,
        total,
        method,
        orderStatus,
        paymentStatus,
        note,
        items: lineItems,
      };
      transactions.unshift(newTx);
      store.writeTransactions(transactions);

      return sendJson(res, 201, {
        ok: true,
        order: newOrder,
        transaction: newTx,
        menus,
        nextOrderId: generateNextOrderId(orders, transactions),
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message || 'Gagal membuat pesanan.' });
    }
  }

  // Update incoming customer order status / payment
  const orderMatch = pathname.match(/^\/api\/kasir\/orders\/([^/]+)$/);
  if (orderMatch && req.method === 'PUT') {
    try {
      const id = orderMatch[1];
      const body = await readJsonBody(req);
      const orders = store.readOrders();
      const idx = orders.findIndex((o) => o.id === id);
      if (idx === -1) {
        return sendJson(res, 404, { ok: false, message: 'Pesanan tidak ditemukan.' });
      }

      const allowedStatus = ['Menunggu', 'Diproses', 'Selesai'];
      const nextStatus = allowedStatus.includes(body.status) ? body.status : orders[idx].status;
      const nextPay = body.paymentStatus === 'Lunas' || body.paymentStatus === 'Belum Bayar'
        ? body.paymentStatus
        : orders[idx].paymentStatus;
      const allowedMethods = ['QRIS', 'Tunai', 'Transfer Bank'];
      const fallbackMethod = allowedMethods.includes(orders[idx].method) ? orders[idx].method : 'Tunai';
      const method = allowedMethods.includes(body.method) ? body.method : fallbackMethod;

      orders[idx] = {
        ...orders[idx],
        status: nextStatus,
        paymentStatus: nextPay,
        method,
      };
      store.writeOrders(orders);

      // Sync or create corresponding transaction record
      const transactions = store.readTransactions();
      const txIdx = transactions.findIndex((t) => t.orderId === id);
      if (txIdx !== -1) {
        transactions[txIdx] = {
          ...transactions[txIdx],
          orderStatus: nextStatus,
          paymentStatus: nextPay,
          method: body.method ? method : transactions[txIdx].method,
        };
      } else {
        transactions.unshift({
          id: generateNextTxId(transactions, orders[idx].date),
          orderId: orders[idx].id,
          date: orders[idx].date,
          time: orders[idx].time,
          customer: orders[idx].customer,
          cashier: session.name,
          total: orders[idx].total,
          method,
          orderStatus: nextStatus,
          paymentStatus: nextPay,
          note: orders[idx].note || '',
          items: orders[idx].items || [],
        });
      }
      store.writeTransactions(transactions);

      return sendJson(res, 200, { ok: true, order: orders[idx], transactions });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message });
    }
  }

  // Update transaction status / payment
  const txMatch = pathname.match(/^\/api\/kasir\/transactions\/([^/]+)$/);
  if (txMatch && req.method === 'PUT') {
    try {
      const id = txMatch[1];
      const body = await readJsonBody(req);
      const transactions = store.readTransactions();
      const idx = transactions.findIndex((t) => t.id === id);
      if (idx === -1) {
        return sendJson(res, 404, { ok: false, message: 'Transaksi tidak ditemukan.' });
      }

      const nextOrderStatus = body.orderStatus === 'Selesai' || body.orderStatus === 'Diproses'
        ? body.orderStatus
        : transactions[idx].orderStatus;
      const nextPay = body.paymentStatus === 'Lunas' || body.paymentStatus === 'Belum Bayar'
        ? body.paymentStatus
        : transactions[idx].paymentStatus;
      const allowedMethods = ['QRIS', 'Tunai', 'Transfer Bank'];
      const method = allowedMethods.includes(body.method) ? body.method : transactions[idx].method;

      transactions[idx] = {
        ...transactions[idx],
        orderStatus: nextOrderStatus,
        paymentStatus: nextPay,
        method,
      };
      store.writeTransactions(transactions);

      if (transactions[idx].orderId) {
        const orders = store.readOrders();
        const oIdx = orders.findIndex((o) => o.id === transactions[idx].orderId);
        if (oIdx !== -1) {
          orders[oIdx] = {
            ...orders[oIdx],
            status: nextOrderStatus,
            paymentStatus: nextPay,
          };
          store.writeOrders(orders);
        }
      }

      return sendJson(res, 200, { ok: true, transaction: transactions[idx] });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message });
    }
  }

  return sendJson(res, 404, { ok: false, message: 'Endpoint kasir tidak ditemukan.' });
}

async function handlePelangganApi(req, res, reqUrl) {
  const session = requirePelanggan(req, res);
  if (!session) return;

  const pathname = reqUrl.pathname;

  if (req.method === 'GET' && pathname === '/api/pelanggan/overview') {
    const users = store.readUsers();
    const userRecord = users.find((u) => u.id === session.id) || session;
    const categories = store.readCategories();
    const menus = store.readMenus();
    const allOrders = store.readOrders();
    const transactions = store.readTransactions();

    const myOrders = allOrders.filter(
      (o) =>
        o.customerId === session.id ||
        String(o.customer || '').toLowerCase() === String(userRecord.name || session.name).toLowerCase()
    );

    return sendJson(res, 200, {
      ok: true,
      user: sanitizeUser(userRecord),
      categories,
      menus,
      orders: myOrders,
      nextOrderId: generateNextOrderId(allOrders, transactions),
    });
  }

  if (req.method === 'POST' && pathname === '/api/pelanggan/orders') {
    try {
      const body = await readJsonBody(req);
      const note = String(body.note || '').trim();
      const allowedMethods = ['QRIS', 'Tunai', 'Transfer Bank'];
      if (body.method !== undefined && !allowedMethods.includes(body.method)) {
        return sendJson(res, 400, { ok: false, message: 'Metode pembayaran tidak valid.' });
      }
      const method = allowedMethods.includes(body.method) ? body.method : 'QRIS';
      const reqItems = Array.isArray(body.items) ? body.items : [];

      if (reqItems.length === 0) {
        return sendJson(res, 400, { ok: false, message: 'Pilih minimal 1 menu untuk dikirim.' });
      }

      const menus = store.readMenus();
      const lineItems = [];
      let total = 0;

      for (const reqItem of reqItems) {
        const qty = Math.floor(Number(reqItem.qty));
        const menu = menus.find((m) => m.id === reqItem.menuId);
        if (!menu || !Number.isFinite(qty) || qty <= 0) {
          return sendJson(res, 400, { ok: false, message: 'Item pesanan tidak valid.' });
        }
        if (menu.stock < qty) {
          return sendJson(res, 409, {
            ok: false,
            message: `Stok ${menu.name} tidak mencukupi (sisa ${menu.stock} porsi).`,
          });
        }
        lineItems.push({
          menuId: menu.id,
          name: menu.name,
          price: Number(menu.price),
          qty,
        });
        total += Number(menu.price) * qty;
      }

      for (const line of lineItems) {
        const menu = menus.find((m) => m.id === line.menuId);
        menu.stock -= line.qty;
      }
      store.writeMenus(menus);

      const allOrders = store.readOrders();
      const transactions = store.readTransactions();
      const today = store.getTodayIso();
      const time = formatNowTime();
      const orderId = generateNextOrderId(allOrders, transactions);

      const users = store.readUsers();
      const userRecord = users.find((u) => u.id === session.id);
      const customerName = userRecord ? userRecord.name : session.name;

      const newOrder = {
        id: orderId,
        date: today,
        time,
        customerId: session.id,
        customer: customerName,
        source: 'Pelanggan',
        method,
        note,
        status: 'Menunggu',
        paymentStatus: 'Belum Bayar',
        total,
        items: lineItems,
      };
      allOrders.unshift(newOrder);
      store.writeOrders(allOrders);

      return sendJson(res, 201, {
        ok: true,
        order: newOrder,
        menus,
        nextOrderId: generateNextOrderId(allOrders, transactions),
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message || 'Gagal mengirim pesanan.' });
    }
  }

  if (req.method === 'PUT' && pathname === '/api/pelanggan/profile') {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const phone = String(body.phone || '').trim();
      const email = String(body.email || '').trim();

      if (name.length < 2) {
        return sendJson(res, 400, { ok: false, message: 'Nama lengkap minimal 2 karakter.' });
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendJson(res, 400, { ok: false, message: 'Format email tidak valid.' });
      }

      const users = store.readUsers();
      const idx = users.findIndex((u) => u.id === session.id);
      if (idx === -1) {
        return sendJson(res, 404, { ok: false, message: 'Akun tidak ditemukan.' });
      }

      users[idx] = {
        ...users[idx],
        name,
        phone,
        email,
      };
      store.writeUsers(users);

      const token = createSessionToken(users[idx]);
      const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;

      return sendJson(
        res,
        200,
        {
          ok: true,
          message: 'Profil berhasil diperbarui.',
          user: sanitizeUser(users[idx]),
        },
        { 'Set-Cookie': cookie }
      );
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: err.message || 'Gagal memperbarui profil.' });
    }
  }

  return sendJson(res, 404, { ok: false, message: 'Endpoint pelanggan tidak ditemukan.' });
}

store.initAllStores();

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = reqUrl.pathname;

  if (pathname.startsWith('/api/admin/')) {
    return handleAdminApi(req, res, reqUrl);
  }

  if (pathname.startsWith('/api/kasir/')) {
    return handleKasirApi(req, res, reqUrl);
  }

  if (pathname.startsWith('/api/pelanggan/')) {
    return handlePelangganApi(req, res, reqUrl);
  }

  if (pathname.startsWith('/api/')) {
    const handled = await handleAuthApi(req, res, pathname);
    if (handled !== null) return;
    return sendJson(res, 404, { ok: false, message: 'Endpoint tidak ditemukan.' });
  }

  if (pathname === '/admin.html') {
    const session = getSessionFromReq(req);
    if (!session) {
      res.writeHead(302, { Location: '/' });
      res.end();
      return;
    }
    if (session.role !== 'Admin') {
      res.writeHead(302, { Location: session.role === 'Kasir' ? '/kasir.html' : '/pelanggan.html' });
      res.end();
      return;
    }
  }

  if (pathname === '/kasir.html') {
    const session = getSessionFromReq(req);
    if (!session) {
      res.writeHead(302, { Location: '/' });
      res.end();
      return;
    }
    if (session.role !== 'Kasir' && session.role !== 'Admin') {
      res.writeHead(302, { Location: '/pelanggan.html' });
      res.end();
      return;
    }
  }

  if (pathname === '/pelanggan.html') {
    const session = getSessionFromReq(req);
    if (!session) {
      res.writeHead(302, { Location: '/' });
      res.end();
      return;
    }
  }

  if (pathname === '/dashboard.html') {
    const session = getSessionFromReq(req);
    if (!session) {
      res.writeHead(302, { Location: '/' });
      res.end();
      return;
    }
    if (session.role === 'Admin') {
      res.writeHead(302, { Location: '/admin.html' });
      res.end();
      return;
    }
    if (session.role === 'Kasir') {
      res.writeHead(302, { Location: '/kasir.html' });
      res.end();
      return;
    }
    res.writeHead(302, { Location: '/pelanggan.html' });
    res.end();
    return;
  }

  return serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Kopi Ruang server berjalan di http://localhost:${PORT}`);
});
