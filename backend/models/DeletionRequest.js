const mongoose = require('mongoose');

const deletionRequestSchema = new mongoose.Schema({
  transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', required: true },
  customerName: { type: String, required: true },
  transactionDate: { type: String, required: true },
  totalAmount: { type: Number, required: true },
  paidAmount: { type: Number, required: true },
  items: { type: Array, required: true },
  requestedBy: { type: String, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewedAt: Date,
  reviewedBy: String,
  stockReversalApplied: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('DeletionRequest', deletionRequestSchema);
