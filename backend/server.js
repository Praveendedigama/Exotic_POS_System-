const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors({
  origin: "*", // ඕනෑම තැනක ඉඳන් Access කරන්න දෙනවා (Vercel + Localhost)
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json());

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Atlas Connected! (Cloud)'))
  .catch(err => console.error('❌ Cloud Connection Error:', err));

// --- MODELS ---
const ProductSchema = new mongoose.Schema({
  colorName: String, 
  unitWeight: Number, 
  unitPrice: Number, 
  stockCount: { type: Number, default: 0 }
});
const Product = mongoose.model('Product', ProductSchema);

// --- UPDATED TRANSACTION SCHEMA ---
const TransactionSchema = new mongoose.Schema({
  customerName: String,
  date: String,
  status: String,
  totalAmount: Number,
  paidAmount: { type: Number, default: 0 },
  items: Array,
  note: String,
  repaymentHistory: [{ date: String, amount: Number }],
  isDeleted: { type: Boolean, default: false }, // [NEW] Soft Delete Flag
  isArchived: { type: Boolean, default: false }
}, { timestamps: true });

const BatchSchema = new mongoose.Schema({
  batchName: String, // උදා: Batch #1 (Jan - Feb)
  startDate: String,
  endDate: String,
  totalSales: Number,
  totalCollected: Number,
  totalDue: Number,
  transactionCount: Number,
  itemsSummary: { type: Object, default: {} },
  customerDebts: [{ 
    customerName: String, 
    totalAmount: Number, 
    paidAmount: Number, 
    balance: Number 
  }]
}, { timestamps: true });

const Batch = mongoose.model('Batch', BatchSchema);

// --- STOCK UPDATE REQUEST SCHEMA ---
const StockUpdateRequestSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  colorName: { type: String, required: true },
  requestedBy: { type: String, required: true }, // Staff username
  requestType: { type: String, enum: ['add', 'subtract'], required: true },
  quantity: { type: Number, required: true },
  currentStock: { type: Number, required: true }, // Snapshot at request time
  newStock: { type: Number, required: true }, // Calculated value
  reason: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewedAt: Date,
  reviewedBy: String // Admin username
}, { timestamps: true });

const StockUpdateRequest = mongoose.model('StockUpdateRequest', StockUpdateRequestSchema);

// --- TRANSACTION DELETION REQUEST SCHEMA ---
const DeletionRequestSchema = new mongoose.Schema({
  transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', required: true },
  customerName: { type: String, required: true },
  transactionDate: { type: String, required: true },
  totalAmount: { type: Number, required: true },
  paidAmount: { type: Number, required: true },
  items: { type: Array, required: true }, // Snapshot of items for stock reversal
  requestedBy: { type: String, required: true }, // Staff/Admin username
  reason: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewedAt: Date,
  reviewedBy: String, // Admin username
  stockReversalApplied: { type: Boolean, default: false }
}, { timestamps: true });

const DeletionRequest = mongoose.model('DeletionRequest', DeletionRequestSchema);

const Transaction = mongoose.model('Transaction', TransactionSchema);

// --- USER SCHEMA ---

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // සරලව තියමු (Real world එකේදී Encrypt කරන්න ඕන)
  role: { type: String, enum: ['admin', 'manager', 'clerk'], default: 'clerk' } 
});

const User = mongoose.model('User', UserSchema);



// --- ROUTES ---

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username, password });
    if (user) {
      // Password match නම් user විස්තර යවන්න
      res.json({ username: user.username, role: user.role }); 
    } else {
      res.status(401).json({ error: "Invalid Credentials" });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Create New User (Admin Only)
app.post('/api/users', async (req, res) => {
  try {
    const newUser = new User(req.body);
    await newUser.save();
    res.json(newUser);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 1. Products (GET, POST, PUT, DELETE)
app.get('/api/products', async (req, res) => {
  const products = await Product.find();
  res.json(products);
});

app.post('/api/products', async (req, res) => {
  const newProduct = new Product(req.body);
  await newProduct.save();
  res.json(newProduct);
});

// Edit Product
app.put('/api/products/:id', async (req, res) => {
  try {
    const updatedProduct = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updatedProduct);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete Product
app.delete('/api/products/:id', async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- TRANSACTION DELETION REQUEST ROUTES ---

// 1. Create Deletion Request (Staff/Admin)
app.post('/api/deletion-requests', async (req, res) => {
  try {
    const { transactionId, requestedBy, reason } = req.body;

    if (!transactionId || !requestedBy || !reason) {
      return res.status(400).json({ error: "All fields are required" });
    }

    // Get transaction data
    const transaction = await Transaction.findById(transactionId);
    if (!transaction) {
      return res.status(404).json({ error: "Transaction not found" });
    }

    if (transaction.isDeleted) {
      return res.status(400).json({ error: "Transaction already deleted" });
    }

    // Create deletion request with transaction snapshot
    const newRequest = new DeletionRequest({
      transactionId,
      customerName: transaction.customerName,
      transactionDate: transaction.date,
      totalAmount: transaction.totalAmount,
      paidAmount: transaction.paidAmount || 0,
      items: transaction.items,
      requestedBy,
      reason,
      status: 'pending'
    });

    await newRequest.save();
    res.json({ message: "Deletion request submitted successfully", request: newRequest });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Get All Pending Deletion Requests (Admin)
app.get('/api/deletion-requests/pending', async (req, res) => {
  try {
    const pendingRequests = await DeletionRequest.find({ status: 'pending' })
      .sort({ createdAt: -1 });
    res.json(pendingRequests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2.5. Get Staff's Own Deletion Requests (All statuses)
app.get('/api/deletion-requests/my/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const myRequests = await DeletionRequest.find({ requestedBy: username })
      .sort({ createdAt: -1 })
      .limit(20); // Last 20 requests
    res.json(myRequests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Get Deletion Requests Count (For Badge)
app.get('/api/deletion-requests/count', async (req, res) => {
  try {
    const count = await DeletionRequest.countDocuments({ status: 'pending' });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Approve Deletion Request with Stock Reversal (Admin)
app.put('/api/deletion-requests/:id/approve', async (req, res) => {
  try {
    const { reviewedBy } = req.body;
    const requestId = req.params.id;

    const request = await DeletionRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: "Request already processed" });
    }

    // Get the transaction
    const transaction = await Transaction.findById(request.transactionId);
    if (!transaction) {
      return res.status(404).json({ error: "Transaction not found" });
    }

    // === CRITICAL: STOCK REVERSAL LOGIC ===
    // Return items back to inventory
    const stockUpdates = [];
    for (const item of request.items) {
      const product = await Product.findById(item.productId);
      if (product) {
        const quantity = parseInt(item.quantity || item.qty || 0);
        product.stockCount += quantity;
        await product.save();
        stockUpdates.push({
          productId: item.productId,
          colorName: item.colorName,
          quantityReturned: quantity,
          newStock: product.stockCount
        });
      }
    }

    // === FINANCIAL REVERSAL: Update Current Batch ===
    // Find the most recent active batch (not archived)
    const activeBatch = await Batch.findOne({ }).sort({ createdAt: -1 }).limit(1);
    
    if (activeBatch) {
      // Subtract from batch totals
      activeBatch.totalSales -= request.totalAmount;
      activeBatch.totalCollected -= request.paidAmount;
      
      const balance = request.totalAmount - request.paidAmount;
      if (balance > 0) {
        activeBatch.totalDue -= balance;
      }

      // Update transaction count
      activeBatch.transactionCount = Math.max(0, activeBatch.transactionCount - 1);

      // Update items summary (subtract quantities)
      for (const item of request.items) {
        const colorName = item.colorName || 'Unknown';
        const qty = parseInt(item.quantity || item.qty || 0);
        
        if (activeBatch.itemsSummary[colorName]) {
          activeBatch.itemsSummary[colorName] -= qty;
          if (activeBatch.itemsSummary[colorName] <= 0) {
            delete activeBatch.itemsSummary[colorName];
          }
        }
      }

      // Update customer debts if applicable
      if (balance > 0) {
        const debtIndex = activeBatch.customerDebts.findIndex(
          d => d.customerName === request.customerName
        );
        
        if (debtIndex !== -1) {
          const debt = activeBatch.customerDebts[debtIndex];
          debt.totalAmount -= request.totalAmount;
          debt.paidAmount -= request.paidAmount;
          debt.balance -= balance;
          
          // Remove if fully cleared
          if (debt.balance <= 0) {
            activeBatch.customerDebts.splice(debtIndex, 1);
          }
        }
      }

      await activeBatch.save();
    }

    // Mark transaction as deleted
    transaction.isDeleted = true;
    await transaction.save();

    // Update deletion request status
    request.status = 'approved';
    request.reviewedAt = new Date();
    request.reviewedBy = reviewedBy || 'Admin';
    request.stockReversalApplied = true;
    await request.save();

    res.json({ 
      message: "Deletion approved. Stock reversed and batch updated.", 
      request,
      stockUpdates,
      batchUpdated: !!activeBatch
    });

  } catch (err) {
    console.error("Approval error:", err);
    res.status(500).json({ error: err.message });
  }
});

// 5. Reject Deletion Request (Admin)
app.put('/api/deletion-requests/:id/reject', async (req, res) => {
  try {
    const { reviewedBy } = req.body;
    const requestId = req.params.id;

    const request = await DeletionRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: "Request already processed" });
    }

    request.status = 'rejected';
    request.reviewedAt = new Date();
    request.reviewedBy = reviewedBy || 'Admin';
    await request.save();

    res.json({ message: "Deletion request rejected", request });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Direct Delete (Legacy - kept for backward compatibility, but should use request system)
app.put('/api/transactions/:id/delete', async (req, res) => {
    try {
        const transaction = await Transaction.findByIdAndUpdate(
            req.params.id, 
            { isDeleted: true }, 
            { new: true }
        );
        res.json(transaction);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- UPDATE TRANSACTION (REPAYMENT) ---
app.put('/api/transactions/:id/repay', async (req, res) => {
  try {
    const { amount } = req.body;
    const sale = await Transaction.findById(req.params.id);

    if (!sale) return res.status(404).json({ message: "Transaction not found" });

    const newPaidAmount = sale.paidAmount + parseFloat(amount);
    if (newPaidAmount > sale.totalAmount) {
      return res.status(400).json({ message: "Payment exceeds total amount!" });
    }

    // ✅ ගෙවන දිනය සහ ගාන වෙනම ලියලා තියාගන්නවා
    const today = new Date().toISOString().split('T')[0];
    sale.repaymentHistory.push({ date: today, amount: parseFloat(amount) });

    sale.paidAmount = newPaidAmount;
    sale.status = sale.paidAmount >= sale.totalAmount ? 'Paid' : 'Partial';

    await sale.save();
    res.json(sale);

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// 3. UPDATE NOTE ROUTE (මේක අලුතින්ම එකතු කරන්න)
app.put('/api/transactions/:id/note', async (req, res) => {
  try {
    const { note } = req.body;
    await Transaction.findByIdAndUpdate(req.params.id, { note: note });
    res.json({ message: "Note updated successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// --- 2. NEW ROUTES FOR BATCHES ---

// Get All Past Batches
app.get('/api/batches', async (req, res) => {
  const batches = await Batch.find().sort({ createdAt: -1 });
  res.json(batches);
});

// End Current Batch (Move active sales to history)
// --- 2. UPDATED END BATCH ROUTE ---
app.post('/api/batches/end', async (req, res) => {
  try {
    const activeTransactions = await Transaction.find({ isDeleted: false, isArchived: false });

    if (activeTransactions.length === 0) {
      return res.status(400).json({ error: "No active transactions to archive" });
    }

    let totalSales = 0;
    let totalCollected = 0;
    let totalDue = 0;
    // [NEW] Item Counting Logic
    let itemsSummary = {}; 
    // [NEW] Customer Debt Tracking
    let customerDebtsMap = {};

    const startDate = activeTransactions[0].date;
    const endDate = new Date().toISOString().split('T')[0];

    activeTransactions.forEach(t => {
       const paid = t.paidAmount !== undefined ? t.paidAmount : (t.status === 'Paid' ? t.totalAmount : 0);
       const balance = t.totalAmount - paid;
       
       totalSales += t.totalAmount;
       totalCollected += paid;
       totalDue += balance;

       // Track customer debts (only if they owe money)
       if (balance > 0) {
         if (customerDebtsMap[t.customerName]) {
           customerDebtsMap[t.customerName].totalAmount += t.totalAmount;
           customerDebtsMap[t.customerName].paidAmount += paid;
           customerDebtsMap[t.customerName].balance += balance;
         } else {
           customerDebtsMap[t.customerName] = {
             customerName: t.customerName,
             totalAmount: t.totalAmount,
             paidAmount: paid,
             balance: balance
           };
         }
       }

       // Loop through items and count colors
       t.items.forEach(item => {
           const color = item.colorName || 'Unknown';
           const qty = parseInt(item.quantity) || parseInt(item.qty) || 0;
           
           if (itemsSummary[color]) {
               itemsSummary[color] += qty;
           } else {
               itemsSummary[color] = qty;
           }
       });
    });

    const batchCount = await Batch.countDocuments();
    const newBatch = new Batch({
      batchName: `Batch #${batchCount + 1}`,
      startDate,
      endDate,
      totalSales,
      totalCollected,
      totalDue,
      transactionCount: activeTransactions.length,
      itemsSummary,
      customerDebts: Object.values(customerDebtsMap)
    });
    
    await newBatch.save();

    await Transaction.updateMany(
      { isDeleted: false, isArchived: false },
      { isArchived: true }
    );

    res.json({ message: "Batch Ended Successfully", batch: newBatch });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get Single Batch by ID
app.get('/api/batches/:id', async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) {
      return res.status(404).json({ error: "Batch not found" });
    }
    res.json(batch);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Settle Partial Debt for a Customer in a Batch
app.post('/api/batches/:id/settle', async (req, res) => {
  try {
    const { customerName, amount } = req.body;
    const batchId = req.params.id;

    if (!customerName || !amount || amount <= 0) {
      return res.status(400).json({ error: "Invalid customer name or amount" });
    }

    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({ error: "Batch not found" });
    }

    // Find the customer debt
    const debtIndex = batch.customerDebts.findIndex(d => d.customerName === customerName);
    if (debtIndex === -1) {
      return res.status(404).json({ error: "Customer debt not found" });
    }

    const debt = batch.customerDebts[debtIndex];
    
    // Validate amount
    if (amount > debt.balance) {
      return res.status(400).json({ error: "Amount exceeds debt balance" });
    }

    // Update debt
    debt.paidAmount += amount;
    debt.balance -= amount;

    // If fully paid, remove from debts array
    if (debt.balance === 0) {
      batch.customerDebts.splice(debtIndex, 1);
    }

    // Update batch totals
    batch.totalCollected += amount;
    batch.totalDue -= amount;

    await batch.save();

    res.json({ 
      message: "Payment settled successfully", 
      batch,
      remainingBalance: debt.balance 
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Transactions (GET, POST)
app.get('/api/sales', async (req, res) => {
  const sales = await Transaction.find().sort({ createdAt: -1 });
  res.json(sales);
});

app.post('/api/transactions', async (req, res) => {
  try {
    const { customerName, date, status, items, totalAmount, paidAmount, note } = req.body;

    const newTransaction = new Transaction({
      customerName, date, status, items, totalAmount, paidAmount, note,
    });
    await newTransaction.save();

    // Stock Update Logic
    for (const item of items) {
      await Product.findByIdAndUpdate(
        item.productId,
        { $inc: { stockCount: -item.quantity } }
      );
    }
    res.status(201).json(newTransaction);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- STOCK UPDATE REQUEST ROUTES ---

// 1. Create Stock Update Request (Staff)
app.post('/api/stock-requests', async (req, res) => {
  try {
    const { productId, requestedBy, requestType, quantity, reason } = req.body;

    if (!productId || !requestedBy || !requestType || !quantity || !reason) {
      return res.status(400).json({ error: "All fields are required" });
    }

    // Get current product data
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    // Calculate new stock
    const currentStock = product.stockCount;
    let newStock;
    
    if (requestType === 'add') {
      newStock = currentStock + parseInt(quantity);
    } else if (requestType === 'subtract') {
      newStock = currentStock - parseInt(quantity);
      if (newStock < 0) {
        return res.status(400).json({ error: "Cannot subtract more than current stock" });
      }
    } else {
      return res.status(400).json({ error: "Invalid request type" });
    }

    // Create request
    const newRequest = new StockUpdateRequest({
      productId,
      productName: product.colorName,
      colorName: product.colorName,
      requestedBy,
      requestType,
      quantity: parseInt(quantity),
      currentStock,
      newStock,
      reason,
      status: 'pending'
    });

    await newRequest.save();
    res.json({ message: "Stock update request submitted successfully", request: newRequest });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Get All Pending Requests (Admin)
app.get('/api/stock-requests/pending', async (req, res) => {
  try {
    const pendingRequests = await StockUpdateRequest.find({ status: 'pending' })
      .sort({ createdAt: -1 });
    res.json(pendingRequests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2.5. Get Staff's Own Requests (All statuses)
app.get('/api/stock-requests/my/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const myRequests = await StockUpdateRequest.find({ requestedBy: username })
      .sort({ createdAt: -1 })
      .limit(20); // Last 20 requests
    res.json(myRequests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Get Pending Requests Count (For Badge)
app.get('/api/stock-requests/count', async (req, res) => {
  try {
    const count = await StockUpdateRequest.countDocuments({ status: 'pending' });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Approve Stock Update Request (Admin)
app.put('/api/stock-requests/:id/approve', async (req, res) => {
  try {
    const { reviewedBy } = req.body;
    const requestId = req.params.id;

    const request = await StockUpdateRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: "Request already processed" });
    }

    // Update product stock
    const product = await Product.findById(request.productId);
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    product.stockCount = request.newStock;
    await product.save();

    // Update request status
    request.status = 'approved';
    request.reviewedAt = new Date();
    request.reviewedBy = reviewedBy || 'Admin';
    await request.save();

    res.json({ 
      message: "Stock update approved and applied", 
      request, 
      updatedProduct: product 
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Reject Stock Update Request (Admin)
app.put('/api/stock-requests/:id/reject', async (req, res) => {
  try {
    const { reviewedBy } = req.body;
    const requestId = req.params.id;

    const request = await StockUpdateRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: "Request already processed" });
    }

    // Update request status
    request.status = 'rejected';
    request.reviewedAt = new Date();
    request.reviewedBy = reviewedBy || 'Admin';
    await request.save();

    res.json({ message: "Stock update request rejected", request });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

//--- SYSTEM RESET ROUTE ---
app.post('/api/reset', async (req, res) => {
  try {
    // 1. Transactions (විකුණුම්) ඔක්කොම මකන්න
    await Transaction.deleteMany({});
    
    // 2. Batch History (පරණ රෙකෝඩ්ස්) ඔක්කොම මකන්න
    await Batch.deleteMany({});
    
    // 3. Products (Inventory) එකත් මකන්න ඕන නම් විතරක් මේ පේළිය uncomment කරන්න:
    // await Product.deleteMany({}); 

    // 4. Products වල Stock එක ආපහු බිංදුවට (0) හදන්න ඕන නම් මේක පාවිච්චි කරන්න (Optional)
    //await Product.updateMany({}, { stockCount: 0 });

    console.log("♻️ System Data Cleared (Inventory Kept Safe)");
    res.json({ message: "Sales & History Cleared Successfully!" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});