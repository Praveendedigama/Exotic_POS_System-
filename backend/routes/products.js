const router = require('express').Router();
const Product = require('../models/Product');
const { requireAuth, requireRole } = require('../middleware/auth');

router.get('/', requireAuth, async (req, res) => {
  try {
    const products = await Product.find().sort({ colorName: 1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireRole(['admin']), async (req, res) => {
  try {
    const { colorName, unitWeight, unitPrice, stockCount, reorderLevel } = req.body;
    const product = new Product({ colorName, unitWeight, unitPrice, stockCount, reorderLevel });
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', requireRole(['admin']), async (req, res) => {
  try {
    const { colorName, unitWeight, unitPrice, stockCount, reorderLevel } = req.body;
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { colorName, unitWeight, unitPrice, stockCount, reorderLevel },
      { new: true, runValidators: true }
    );
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireRole(['admin']), async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
