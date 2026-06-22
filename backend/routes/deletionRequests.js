const router = require('express').Router();
const DeletionRequest = require('../models/DeletionRequest');
const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const Batch = require('../models/Batch');
const { requireAuth, requireRole } = require('../middleware/auth');

router.post('/', requireAuth, async (req, res) => {
  try {
    const { transactionId, requestedBy, reason } = req.body;
    if (!transactionId || !requestedBy || !reason) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const transaction = await Transaction.findById(transactionId);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    if (transaction.isDeleted) return res.status(400).json({ error: 'Transaction already deleted' });

    const existing = await DeletionRequest.findOne({ transactionId, status: 'pending' });
    if (existing) return res.status(400).json({ error: 'A pending deletion request already exists for this transaction' });

    const request = new DeletionRequest({
      transactionId,
      customerName: transaction.customerName,
      transactionDate: transaction.date,
      totalAmount: transaction.totalAmount,
      paidAmount: transaction.paidAmount || 0,
      items: transaction.items,
      requestedBy,
      reason,
    });
    await request.save();
    res.json({ message: 'Deletion request submitted', request });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/pending', requireRole(['admin']), async (req, res) => {
  try {
    const requests = await DeletionRequest.find({ status: 'pending' }).sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/count', requireRole(['admin']), async (req, res) => {
  try {
    const count = await DeletionRequest.countDocuments({ status: 'pending' });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/my/:username', requireAuth, async (req, res) => {
  try {
    const requests = await DeletionRequest.find({ requestedBy: req.params.username })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/approve', requireRole(['admin']), async (req, res) => {
  try {
    const request = await DeletionRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'pending') return res.status(400).json({ error: 'Request already processed' });

    const transaction = await Transaction.findById(request.transactionId);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });

    // Reverse stock
    const stockUpdates = [];
    for (const item of request.items) {
      const qty = parseInt(item.quantity || item.qty || 0);
      if (!item.productId || !qty) continue;
      const product = await Product.findByIdAndUpdate(
        item.productId,
        { $inc: { stockCount: qty } },
        { new: true }
      );
      if (product) stockUpdates.push({ colorName: item.colorName, quantityReturned: qty, newStock: product.stockCount });
    }

    // Find the batch that actually contains this transaction (by date range and archived state)
    // We target the batch whose date range covers the transaction date, not just the latest one.
    const targetBatch = await Batch.findOne({
      startDate: { $lte: request.transactionDate },
      endDate: { $gte: request.transactionDate },
    }).sort({ createdAt: -1 });

    let batchUpdated = false;
    if (targetBatch) {
      targetBatch.totalSales = Math.max(0, targetBatch.totalSales - request.totalAmount);
      targetBatch.totalCollected = Math.max(0, targetBatch.totalCollected - request.paidAmount);
      const balance = request.totalAmount - request.paidAmount;
      if (balance > 0) targetBatch.totalDue = Math.max(0, targetBatch.totalDue - balance);
      targetBatch.transactionCount = Math.max(0, (targetBatch.transactionCount || 1) - 1);

      for (const item of request.items) {
        const color = item.colorName || 'Unknown';
        const qty = parseInt(item.quantity || item.qty || 0);
        if (targetBatch.itemsSummary[color] !== undefined) {
          targetBatch.itemsSummary[color] -= qty;
          if (targetBatch.itemsSummary[color] <= 0) delete targetBatch.itemsSummary[color];
        }
      }
      targetBatch.markModified('itemsSummary');

      if (balance > 0) {
        const debtIdx = targetBatch.customerDebts.findIndex(d => d.customerName === request.customerName);
        if (debtIdx !== -1) {
          const debt = targetBatch.customerDebts[debtIdx];
          debt.totalAmount -= request.totalAmount;
          debt.paidAmount -= request.paidAmount;
          debt.balance -= balance;
          if (debt.balance <= 0) targetBatch.customerDebts.splice(debtIdx, 1);
          targetBatch.markModified('customerDebts');
        }
      }
      await targetBatch.save();
      batchUpdated = true;
    }

    transaction.isDeleted = true;
    await transaction.save();

    request.status = 'approved';
    request.reviewedAt = new Date();
    request.reviewedBy = req.body.reviewedBy || 'Admin';
    request.stockReversalApplied = true;
    await request.save();

    res.json({ message: 'Deletion approved. Stock reversed.', request, stockUpdates, batchUpdated });
  } catch (err) {
    console.error('Approval error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/reject', requireRole(['admin']), async (req, res) => {
  try {
    const request = await DeletionRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'pending') return res.status(400).json({ error: 'Request already processed' });

    request.status = 'rejected';
    request.reviewedAt = new Date();
    request.reviewedBy = req.body.reviewedBy || 'Admin';
    await request.save();

    res.json({ message: 'Request rejected', request });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
