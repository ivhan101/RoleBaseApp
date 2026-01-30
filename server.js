const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
const PORT = 3000;
const SECRET_KEY = '123456789';

// Allow all origins during development (simpler local dev). If you want to
// restrict origins, update this to an array of allowed origins.
app.use(cors());

app.use(express.json());

// Serve frontend static files from /public so visiting / returns index.html
app.use(express.static(path.join(__dirname, 'public')));

// Optional root route (in case static middleware is not used by client)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* In-memory users (MySQL-ready later) */
let users = [
  {
    id: 1,
    username: 'user1',
    password: bcrypt.hashSync('pass1', 10),
    role: 'admin'
  },
  {
    id: 2,
    username: 'user2',
    password: bcrypt.hashSync('pass2', 10),
    role: 'user'
  }
];

/* Sample app data (in-memory) */
let departments = [
  { id: 1, name: 'Engineering', description: 'Builds product' },
  { id: 2, name: 'HR', description: 'People ops' }
];

let employees = [
  { id: 101, name: 'Alice', position: 'Engineer', department: 'Engineering' },
  { id: 102, name: 'Bob', position: 'HR Manager', department: 'HR' }
];

let requests = [
  { id: 1, userId: 2, type: 'Equipment', items: ['Laptop'], status: 'pending', createdAt: Date.now() }
];

/* ===================== AUTH MIDDLEWARE ===================== */

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

function authorizeRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({ message: 'Access denied' });
    }
    next();
  };
}

/* ===================== ROUTES ===================== */

app.post('/api/register', async (req, res) => {
  const { username, password, role = 'user' } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password required' });
  }

  if (users.find(u => u.username === username)) {
    return res.status(400).json({ message: 'Username already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  users.push({
    id: users.length + 1,
    username,
    password: hashedPassword,
    role
  });

  res.status(201).json({ message: 'User registered' });
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;

  const user = users.find(u => u.username === username);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    SECRET_KEY,
    { expiresIn: '1h' }
  );

  res.json({ token });
});

app.get('/api/profile', authenticateToken, (req, res) => {
  res.json({
    username: req.user.username,
    role: req.user.role
  });
});

app.get(
  '/api/admin/dashboard',
  authenticateToken,
  authorizeRole('admin'),
  (req, res) => {
    res.json({ message: 'Welcome Admin!' });
  }
);

/* ===================== APP DATA ROUTES ===================== */

// Admin: list accounts
app.get('/api/accounts', authenticateToken, authorizeRole('admin'), (req, res) => {
  const accounts = users.map(u => ({ username: u.username, role: u.role }));
  res.json({ accounts });
});

// Admin: delete account
app.delete('/api/accounts/:username', authenticateToken, authorizeRole('admin'), (req, res) => {
  const { username } = req.params;
  const idx = users.findIndex(u => u.username === username);
  if (idx === -1) return res.status(404).json({ message: 'Account not found' });
  users.splice(idx, 1);
  res.json({ message: 'Account deleted' });
});

// Departments (any authenticated)
app.get('/api/departments', authenticateToken, (req, res) => {
  res.json({ departments });
});

// Employees (any authenticated)
app.get('/api/employees', authenticateToken, (req, res) => {
  res.json({ employees });
});

// Requests (authenticated). Users see their requests; admin sees all.
app.get('/api/requests', authenticateToken, (req, res) => {
  if (req.user.role === 'admin') return res.json({ requests });
  const userRequests = requests.filter(r => r.userId === req.user.id);
  res.json({ requests: userRequests });
});

app.post('/api/requests', authenticateToken, (req, res) => {
  const { type, items } = req.body;
  if (!type || !Array.isArray(items)) return res.status(400).json({ message: 'Invalid request' });
  const newReq = { id: requests.length + 1, userId: req.user.id, type, items, status: 'pending', createdAt: Date.now() };
  requests.push(newReq);
  res.status(201).json({ request: newReq });
});

/* ===================== START SERVER ===================== */

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
  console.log('Admin: user1 / pass1');
  console.log('User: user2 / pass2');
});
