const mongoose = require('mongoose');

const stockRequestSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  colorName: { type: String, required: true },
  requestedBy: { type: String, required: true },
  requestType: { type: String, enum: ['add', 'subtract'], required: true },
  quantity: { type: Number, required: true, min: 1 },
  currentStock: { type: Number, required: true },
  newStock: { type: Number, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewedAt: Date,
  reviewedBy: String,
}, { timestamps: true });

module.exports = mongoose.model('StockUpdateRequest', stockRequestSchema);
