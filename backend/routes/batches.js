const router = require('express').Router();
const Batch = require('../models/Batch');
const Transaction = require('../models/Transaction');
const { requireAuth, requireRole } = require('../middleware/auth');

router.get('/', requireAuth, async (req, res) => {
  try {
    const batches = await Batch.find().sort({ createdAt: -1 });
    res.json(batches);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ error: 'Batch not found' });
    res.json(batch);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/end', requireRole(['admin']), async (req, res) => {
  try {
    const active = await Transaction.find({ isDeleted: false, isArchived: false });
    if (active.length === 0) {
      return res.status(400).json({ error: 'No active transactions to archive' });
    }

    let totalSales = 0, totalCollected = 0, totalDue = 0;
    const itemsSummary = {};
    const customerDebtsMap = {};

    const startDate = active.reduce((min, t) => t.date < min ? t.date : min, active[0].date);
    const endDate = new Date().toISOString().split('T')[0];

    for (const t of active) {
      const paid = t.paidAmount ?? 0;
      const balance = t.totalAmount - paid;
      totalSales += t.totalAmount;
      totalCollected += paid;
      totalDue += balance;

      if (balance > 0) {
        if (customerDebtsMap[t.customerName]) {
          customerDebtsMap[t.customerName].totalAmount += t.totalAmount;
          customerDebtsMap[t.customerName].paidAmount += paid;
          customerDebtsMap[t.customerName].balance += balance;
        } else {
          customerDebtsMap[t.customerName] = { customerName: t.customerName, totalAmount: t.totalAmount, paidAmount: paid, balance };
        }
      }

      for (const item of t.items) {
        const color = item.colorName || 'Unknown';
        const qty = parseInt(item.quantity) || 0;
        itemsSummary[color] = (itemsSummary[color] || 0) + qty;
      }
    }

    const batchCount = await Batch.countDocuments();
    const newBatch = new Batch({
      batchName: `Batch #${batchCount + 1}`,
      startDate,
      endDate,
      totalSales,
      totalCollected,
      totalDue,
      transactionCount: active.length,
      itemsSummary,
      customerDebts: Object.values(customerDebtsMap),
    });
    await newBatch.save();

    await Transaction.updateMany({ isDeleted: false, isArchived: false }, { isArchived: true });

    res.json({ message: 'Batch ended successfully', batch: newBatch });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Settle a customer's debt in a specific batch
router.post('/:id/settle', requireAuth, async (req, res) => {
  try {
    const { customerName, amount } = req.body;
    const payment = parseFloat(amount);
    if (!customerName || !payment || payment <= 0) {
      return res.status(400).json({ error: 'Invalid customer name or amount' });
    }

    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ error: 'Batch not found' });

    const debtIndex = batch.customerDebts.findIndex(d => d.customerName === customerName);
    if (debtIndex === -1) return res.status(404).json({ error: 'Customer debt not found' });

    const debt = batch.customerDebts[debtIndex];
    if (payment > debt.balance) return res.status(400).json({ error: 'Amount exceeds debt balance' });

    debt.paidAmount += payment;
    debt.balance -= payment;
    if (debt.balance === 0) batch.customerDebts.splice(debtIndex, 1);

    batch.totalCollected += payment;
    batch.totalDue -= payment;
    batch.markModified('customerDebts');
    await batch.save();

    res.json({ message: 'Payment settled', batch, remainingBalance: debt.balance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
