const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  colorName: { type: String, required: true, trim: true },
  unitWeight: { type: Number, default: 0 },
  unitPrice: { type: Number, required: true, min: 0 },
  stockCount: { type: Number, default: 0, min: 0 },
  // Per-product low-stock threshold (replaces the hard-coded "< 5" rule)
  reorderLevel: { type: Number, default: 5, min: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
