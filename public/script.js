const API_BASE = 'http://localhost:3000';
let currentUser = null;

// DOM elements used by the app
const loginForm = document.getElementById('loginForm');
const loginEmail = document.getElementById('loginEmail');
const loginPw = document.getElementById('loginPw');
const loginError = document.getElementById('loginError');

const registerForm = document.getElementById('registerForm');
const regUsername = document.getElementById('regUsername');
const regPassword = document.getElementById('regPassword');
const registerError = document.getElementById('registerError');

const logoutBtn = document.getElementById('logoutBtn');
const profileBox = document.getElementById('profileBox');
const navUsername = document.getElementById('nav-username');

/* ================= AUTH ================= */

// Helper: perform login and set session
async function login(username, password) {
  try {
    const response = await fetch(`${API_BASE}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (response.ok) {
      sessionStorage.setItem('authToken', data.token);
      await loadProfile();
      return { ok: true, user: currentUser };
    } else {
      return { ok: false, error: data.message || 'Login failed' };
    }
  } catch (err) {
    return { ok: false, error: 'Network error' };
  }
}

/* LOGIN */
loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  loginError.textContent = '';

  const result = await login(loginEmail.value, loginPw.value);
  if (result.ok) {
    navigateTo('#/profile');
  } else {
    loginError.textContent = result.error;
  }
});

/* REGISTRATION */
registerForm.addEventListener('submit', async e => {
  e.preventDefault();
  registerError.textContent = '';

  try {
    const res = await fetch(`${API_BASE}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: regUsername.value,
        password: regPassword.value,
        role: 'user'
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Registration failed');

    alert('Registration successful. You can now log in.');
    navigateTo('#/login');
  } catch (err) {
    registerError.textContent = err.message;
  }
});

/* LOGOUT */
logoutBtn.addEventListener('click', e => {
  e.preventDefault();
  sessionStorage.removeItem('authToken');
  currentUser = null;
  setAuthState(false, null);
  navigateTo('#/');
});

/* LOAD PROFILE */
async function loadProfile() {
  const token = sessionStorage.getItem('authToken');
  if (!token) return;

  try {
    const res = await fetch(`${API_BASE}/api/profile`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Session expired');

    const data = await res.json();
    currentUser = { username: data.username, role: data.role };
    setAuthState(true, currentUser);
  } catch {
    logout();
  }
}

function logout() {
  sessionStorage.removeItem('authToken');
  currentUser = null;
  setAuthState(false, null);
  navigateTo('#/');
}

/* ================= UI STATE ================= */
function setAuthState(isAuth, user) {
  document.body.classList.toggle('authenticated', isAuth);
  document.body.classList.toggle('not-authenticated', !isAuth);
  document.body.classList.toggle('is-admin', user?.role === 'admin');

  document.getElementById('nav-username').textContent = user ? user.username : '';
}

/* ================= ROUTING ================= */
function navigateTo(hash) {
  location.hash = hash;
}

function handleRouting() {
  const hash = location.hash || '#/';
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

  const routes = {
    '#/': 'home-page',
    '#/login': 'login-page',
    '#/register': 'register-page',
    '#/profile': 'profile-page',
    '#/accounts': 'accounts-page',
    '#/departments': 'departments-page',
    '#/employees': 'employees-page',
    '#/requests': 'requests-page',
    '#/admin': 'admin-page'
  };

  // Access control
  if ((hash === '#/profile' || hash === '#/requests') && !currentUser)
    return navigateTo('#/login');

  if (['#/accounts', '#/departments', '#/employees', '#/admin'].includes(hash) 
      && currentUser?.role !== 'admin') return navigateTo('#/');

  const page = document.getElementById(routes[hash]);
  if (page) page.classList.add('active');

  // Render pages
  if (hash === '#/profile') renderProfile();
  if (hash === '#/accounts') fetchAndRenderAccounts();
  if (hash === '#/departments') fetchAndRenderDepartments();
  if (hash === '#/employees') fetchAndRenderEmployees();
  if (hash === '#/requests') fetchAndRenderRequests();
}

/* ================= PROFILE ================= */
function renderProfile() {
  profileBox.innerHTML = `
    <p><b>Username:</b> ${currentUser.username}</p>
    <p><b>Role:</b> ${currentUser.role}</p>
  `;
}

/* ================= FETCH & RENDER SPA DATA ================= */

async function fetchWithAuth(url, options = {}) {
  const token = sessionStorage.getItem('authToken');
  const headers = options.headers || {};
  headers['Authorization'] = `Bearer ${token}`;
  options.headers = headers;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error((await res.json()).message || 'API Error');
  return await res.json();
}

/* ACCOUNTS */
async function fetchAndRenderAccounts() {
  try {
    const data = await fetchWithAuth(`${API_BASE}/api/accounts`);
    const tbody = document.getElementById('accountsTableBody');
    tbody.innerHTML = '';
    data.accounts.forEach((a, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${a.username}</td>
        <td>${a.role}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary edit-acc">Edit</button>
          <button class="btn btn-sm btn-outline-danger delete-acc">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
      tr.querySelector('.edit-acc').addEventListener('click', () => alert('Edit not implemented'));
      tr.querySelector('.delete-acc').addEventListener('click', async () => {
        if (!confirm('Delete account?')) return;
        await fetchWithAuth(`${API_BASE}/api/accounts/${a.username}`, { method: 'DELETE' });
        fetchAndRenderAccounts();
      });
    });
  } catch (err) {
    alert(err.message);
  }
}

/* DEPARTMENTS */
async function fetchAndRenderDepartments() {
  try {
    const data = await fetchWithAuth(`${API_BASE}/api/departments`);
    const tbody = document.getElementById('departmentsTableBody');
    tbody.innerHTML = '';
    data.departments.forEach(d => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${d.name}</td>
        <td>${d.description || ''}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    alert(err.message);
  }
}

/* EMPLOYEES */
async function fetchAndRenderEmployees() {
  try {
    const data = await fetchWithAuth(`${API_BASE}/api/employees`);
    const tbody = document.getElementById('employeesTableBody');
    tbody.innerHTML = '';
    data.employees.forEach(e => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${e.id}</td>
        <td>${e.name}</td>
        <td>${e.position}</td>
        <td>${e.department}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    alert(err.message);
  }
}

/* REQUESTS */
async function fetchAndRenderRequests() {
  try {
    const data = await fetchWithAuth(`${API_BASE}/api/requests`);
    const container = document.getElementById('reqContent');
    container.innerHTML = '';
    if (!data.requests || data.requests.length === 0) {
      container.innerHTML = `<p class="text-muted">No requests yet.</p>`;
      return;
    }
    data.requests.forEach(r => {
      const div = document.createElement('div');
      div.className = 'card mb-2';
      div.innerHTML = `
        <div class="card-body">
          <h6>${r.type} <small class="text-muted">(${r.status})</small></h6>
          <ul>${r.items.map(i=>`<li>${i}</li>`).join('')}</ul>
          <div class="text-muted small">Submitted: ${new Date(r.createdAt).toLocaleString()}</div>
        </div>
      `;
      container.appendChild(div);
    });
  } catch (err) {
    alert(err.message);
  }
}

/* ================= INITIALIZE ================= */
async function init() {
  await loadProfile();
  handleRouting();
  window.addEventListener('hashchange', handleRouting);
}

document.addEventListener('DOMContentLoaded', init);
