const mongoose = require('mongoose');

const batchSchema = new mongoose.Schema({
  batchName: String,
  startDate: String,
  endDate: String,
  totalSales: Number,
  totalCollected: Number,
  totalDue: Number,
  transactionCount: Number,
  itemsSummary: { type: mongoose.Schema.Types.Mixed, default: {} },
  customerDebts: [{
    customerName: String,
    totalAmount: Number,
    paidAmount: Number,
    balance: Number,
  }],
}, { timestamps: true });

module.exports = mongoose.model('Batch', batchSchema);
