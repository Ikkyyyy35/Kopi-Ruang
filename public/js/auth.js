(() => {
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const panelLogin = document.getElementById('panel-login');
  const panelRegister = document.getElementById('panel-register');
  const goToRegister = document.getElementById('go-to-register');
  const goToLogin = document.getElementById('go-to-login');
  const alertBox = document.getElementById('alert-box');

  const loginForm = document.getElementById('login-form');
  const loginUsername = document.getElementById('login-username');
  const loginPassword = document.getElementById('login-password');
  const loginSubmit = document.getElementById('login-submit');

  const registerForm = document.getElementById('register-form');
  const regName = document.getElementById('reg-name');
  const regUsername = document.getElementById('reg-username');
  const regPassword = document.getElementById('reg-password');
  const regConfirm = document.getElementById('reg-confirm');
  const registerSubmit = document.getElementById('register-submit');
  const strengthFill = document.getElementById('strength-fill');

  const helpTrigger = document.getElementById('help-trigger');
  const helpPopover = document.getElementById('help-popover');
  const helpClose = document.getElementById('help-close');

  function redirectByRole(user) {
    if (user && user.role === 'Admin') {
      window.location.href = '/admin.html';
    } else if (user && user.role === 'Kasir') {
      window.location.href = '/kasir.html';
    } else if (user && user.role === 'Pelanggan') {
      window.location.href = '/pelanggan.html';
    } else {
      window.location.href = '/dashboard.html';
    }
  }

  // Check if user already has an active session
  fetch('/api/me')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.ok) {
        redirectByRole(data.user);
      }
    })
    .catch(() => {});

  function showAlert(message, type = 'error') {
    alertBox.textContent = message;
    alertBox.className = `alert-box ${type}`;
  }

  function clearAlert() {
    alertBox.textContent = '';
    alertBox.className = 'alert-box hidden';
  }

  function switchMode(mode, preserveAlert = false) {
    if (!preserveAlert) clearAlert();
    const isLogin = mode === 'login';

    tabLogin.classList.toggle('active', isLogin);
    tabLogin.setAttribute('aria-selected', String(isLogin));
    panelLogin.classList.toggle('hidden', !isLogin);

    tabRegister.classList.toggle('active', !isLogin);
    tabRegister.setAttribute('aria-selected', String(!isLogin));
    panelRegister.classList.toggle('hidden', isLogin);

    if (isLogin) {
      loginUsername.focus();
    } else {
      regName.focus();
    }
  }

  function setLoading(button, loading) {
    const spinner = button.querySelector('.btn-spinner');
    button.disabled = loading;
    if (spinner) {
      spinner.classList.toggle('hidden', !loading);
    }
  }

  tabLogin.addEventListener('click', () => switchMode('login'));
  tabRegister.addEventListener('click', () => switchMode('register'));
  goToRegister.addEventListener('click', () => switchMode('register'));
  goToLogin.addEventListener('click', () => switchMode('login'));

  // Toggle "Lihat" / "Tutup" password visibility
  document.querySelectorAll('.toggle-password').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Tutup' : 'Lihat';
      btn.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Lihat password');
    });
  });

  // Simple password strength indicator on registration
  regPassword.addEventListener('input', () => {
    const val = regPassword.value;
    let score = 0;
    if (val.length >= 6) score += 1;
    if (val.length >= 10) score += 1;
    if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score += 1;
    if (/[^A-Za-z0-9]/.test(val)) score += 1;

    const widths = ['0%', '30%', '55%', '80%', '100%'];
    const colors = ['transparent', '#d9534f', '#e09b3d', '#82a853', '#2e7d4f'];
    const idx = val.length === 0 ? 0 : Math.max(1, score);
    strengthFill.style.width = widths[idx];
    strengthFill.style.backgroundColor = colors[idx];
  });

  // Handle Login submit
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const username = loginUsername.value.trim();
    const password = loginPassword.value;

    if (!username || !password) {
      showAlert('Silakan masukkan username dan password Anda.', 'error');
      return;
    }

    setLoading(loginSubmit, true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showAlert(data.message || 'Gagal masuk ke sistem.', 'error');
        setLoading(loginSubmit, false);
        return;
      }

      showAlert(data.message || 'Berhasil masuk! Mengalihkan...', 'success');
      setTimeout(() => {
        redirectByRole(data.user);
      }, 500);
    } catch {
      showAlert('Tidak dapat terhubung ke server. Coba lagi.', 'error');
      setLoading(loginSubmit, false);
    }
  });

  // Handle Registration submit
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const selectedRole = registerForm.querySelector('input[name="role"]:checked');
    const role = selectedRole ? selectedRole.value : 'Pelanggan';
    const name = regName.value.trim();
    const username = regUsername.value.trim().toLowerCase();
    const password = regPassword.value;
    const confirmPassword = regConfirm.value;

    if (name.length < 2) {
      showAlert('Nama lengkap minimal 2 karakter.', 'error');
      return;
    }

    if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
      showAlert('Username harus 3–24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).', 'error');
      return;
    }

    if (password.length < 6) {
      showAlert('Password minimal 6 karakter.', 'error');
      return;
    }

    if (password !== confirmPassword) {
      showAlert('Konfirmasi password tidak cocok.', 'error');
      return;
    }

    setLoading(registerSubmit, true);
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, name, username, password, confirmPassword }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showAlert(data.message || 'Gagal membuat akun.', 'error');
        setLoading(registerSubmit, false);
        return;
      }

      setLoading(registerSubmit, false);
      registerForm.reset();
      strengthFill.style.width = '0%';
      switchMode('login', true);
      loginUsername.value = data.user.username;
      loginPassword.value = '';
      loginPassword.focus();
      showAlert(data.message || 'Akun berhasil dibuat! Silakan masuk.', 'success');
    } catch {
      showAlert('Tidak dapat terhubung ke server. Coba lagi.', 'error');
      setLoading(registerSubmit, false);
    }
  });

  // Help popover toggle
  function toggleHelp(forceOpen) {
    const isHidden = helpPopover.classList.contains('hidden');
    const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : isHidden;
    helpPopover.classList.toggle('hidden', !nextOpen);
    helpTrigger.setAttribute('aria-expanded', String(nextOpen));
  }

  helpTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHelp();
  });

  helpClose.addEventListener('click', () => toggleHelp(false));

  document.addEventListener('click', (e) => {
    if (!helpPopover.classList.contains('hidden') && !helpPopover.contains(e.target) && e.target !== helpTrigger) {
      toggleHelp(false);
    }
  });
})();
