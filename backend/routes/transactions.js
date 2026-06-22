const router = require('express').Router();
const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getAuth } = require('@clerk/express');

// GET /api/sales?page=1&limit=50
router.get('/', requireAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 50));
    const skip = (page - 1) * limit;

    const filter = { isDeleted: false, isArchived: false };
    const [data, total] = await Promise.all([
      Transaction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Transaction.countDocuments(filter),
    ]);

    res.json({ data, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/transactions — sale with oversell prevention + compensating rollback
router.post('/', requireAuth, async (req, res) => {
  const { customerName, status, items, paidAmount, note } = req.body;

  // 1. Validate stock for all items before touching anything
  try {
    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) return res.status(404).json({ error: `Product not found: ${item.productId}` });
      if (product.stockCount < item.quantity) {
        return res.status(409).json({
          error: `Insufficient stock for ${product.colorName}: have ${product.stockCount}, need ${item.quantity}`,
        });
      }
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  // 2. Save the transaction (server sets date and recomputes total)
  const auth = getAuth(req);
  const serverTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const transaction = new Transaction({
    customerName,
    date: new Date().toISOString().split('T')[0],
    status,
    totalAmount: serverTotal,
    paidAmount: parseFloat(paidAmount) || 0,
    items,
    note: note || '',
    createdBy: auth?.sessionClaims?.username || auth?.userId || '',
  });

  try {
    await transaction.save();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  // 3. Decrement stock — compensate if any update fails
  const decremented = [];
  try {
    for (const item of items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: -item.quantity } });
      decremented.push(item);
    }
  } catch (err) {
    // Rollback: restore stock that was already decremented
    for (const item of decremented) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: item.quantity } }).catch(() => {});
    }
    // Delete the saved transaction
    await Transaction.findByIdAndDelete(transaction._id).catch(() => {});
    return res.status(500).json({ error: 'Sale failed during stock update — transaction rolled back' });
  }

  res.status(201).json(transaction);
});

// PUT /api/transactions/:id/repay
router.put('/:id/repay', requireAuth, async (req, res) => {
  try {
    const { amount } = req.body;
    const sale = await Transaction.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Transaction not found' });

    const payment = parseFloat(amount);
    if (!payment || payment <= 0) return res.status(400).json({ error: 'Invalid amount' });

    const newPaid = sale.paidAmount + payment;
    if (newPaid > sale.totalAmount) {
      return res.status(400).json({ error: 'Payment exceeds total amount' });
    }

    const today = new Date().toISOString().split('T')[0];
    sale.repaymentHistory.push({ date: today, amount: payment });
    sale.paidAmount = newPaid;
    sale.status = newPaid >= sale.totalAmount ? 'Paid' : 'Partial';
    await sale.save();

    res.json(sale);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/transactions/:id/note
router.put('/:id/note', requireAuth, async (req, res) => {
  try {
    const { note } = req.body;
    const sale = await Transaction.findByIdAndUpdate(req.params.id, { note }, { new: true });
    if (!sale) return res.status(404).json({ error: 'Transaction not found' });
    res.json({ message: 'Note updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/transactions/:id/delete (soft delete, admin only)
router.put('/:id/delete', requireRole(['admin']), async (req, res) => {
  try {
    const transaction = await Transaction.findByIdAndUpdate(
      req.params.id,
      { isDeleted: true },
      { new: true }
    );
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    res.json(transaction);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
