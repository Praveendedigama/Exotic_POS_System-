require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { attachAuth, requireRole } = require('./middleware/auth');
const Transaction = require('./models/Transaction');
const Batch = require('./models/Batch');

const app = express();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS: only allow the configured frontend origin ───────────────────────────
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map(o => o.trim());
app.use(cors({
  origin: (origin, cb) => {
    // Allow server-to-server / curl (no origin) and listed origins
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Rate limiting ─────────────────────────────────────────────────────────────
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));

app.use(express.json({ limit: '100kb' }));

// ── Attach Clerk auth to every request ───────────────────────────────────────
app.use(attachAuth);

// ── Database ──────────────────────────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => { console.error('❌ MongoDB connection error:', err); process.exit(1); });

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/products',          require('./routes/products'));
app.use('/api/sales',             require('./routes/transactions'));
app.use('/api/transactions',      require('./routes/transactions'));
app.use('/api/batches',           require('./routes/batches'));
app.use('/api/stock-requests',    require('./routes/stockRequests'));
app.use('/api/deletion-requests', require('./routes/deletionRequests'));

// ── System reset (admin only) ─────────────────────────────────────────────────
app.post('/api/reset', requireRole(['admin']), async (req, res) => {
  try {
    await Promise.all([Transaction.deleteMany({}), Batch.deleteMany({})]);
    console.log('♻️  System data cleared');
    res.json({ message: 'Sales & history cleared successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// ── 404 catch-all ─────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
