const router = require('express').Router();
const StockUpdateRequest = require('../models/StockRequest');
const Product = require('../models/Product');
const { requireAuth, requireRole } = require('../middleware/auth');

router.post('/', requireAuth, async (req, res) => {
  try {
    const { productId, requestedBy, requestType, quantity, reason } = req.body;
    if (!productId || !requestedBy || !requestType || !quantity || !reason) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const qty = parseInt(quantity);
    const currentStock = product.stockCount;
    let newStock;

    if (requestType === 'add') {
      newStock = currentStock + qty;
    } else if (requestType === 'subtract') {
      newStock = currentStock - qty;
      if (newStock < 0) return res.status(400).json({ error: 'Cannot subtract more than current stock' });
    } else {
      return res.status(400).json({ error: 'Invalid request type' });
    }

    const request = new StockUpdateRequest({
      productId,
      productName: product.colorName,
      colorName: product.colorName,
      requestedBy,
      requestType,
      quantity: qty,
      currentStock,
      newStock,
      reason,
    });
    await request.save();
    res.json({ message: 'Stock update request submitted', request });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/pending', requireRole(['admin']), async (req, res) => {
  try {
    const requests = await StockUpdateRequest.find({ status: 'pending' }).sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/count', requireRole(['admin']), async (req, res) => {
  try {
    const count = await StockUpdateRequest.countDocuments({ status: 'pending' });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/my/:username', requireAuth, async (req, res) => {
  try {
    const requests = await StockUpdateRequest.find({ requestedBy: req.params.username })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/approve', requireRole(['admin']), async (req, res) => {
  try {
    const request = await StockUpdateRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'pending') return res.status(400).json({ error: 'Request already processed' });

    const product = await Product.findById(request.productId);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    product.stockCount = request.newStock;
    await product.save();

    request.status = 'approved';
    request.reviewedAt = new Date();
    request.reviewedBy = req.body.reviewedBy || 'Admin';
    await request.save();

    res.json({ message: 'Stock update approved', request, updatedProduct: product });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/reject', requireRole(['admin']), async (req, res) => {
  try {
    const request = await StockUpdateRequest.findById(req.params.id);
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
