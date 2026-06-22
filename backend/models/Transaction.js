const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  colorName: String,
  quantity: Number,
  price: Number,
}, { _id: false });

const transactionSchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true },
  // Business date (YYYY-MM-DD). Set by the server, never trusted from the client.
  date: { type: String, required: true },
  status: { type: String, enum: ['Paid', 'Credit', 'Partial'], default: 'Paid' },
  totalAmount: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  items: { type: [itemSchema], required: true },
  note: { type: String, default: '' },
  repaymentHistory: [{ date: String, amount: Number }],
  isDeleted: { type: Boolean, default: false },
  isArchived: { type: Boolean, default: false },
  createdBy: { type: String, default: '' },
}, { timestamps: true });

// Indexes that match how we actually query (active list, bin, ordering)
transactionSchema.index({ isDeleted: 1, isArchived: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
