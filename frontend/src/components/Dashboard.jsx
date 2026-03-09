import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShoppingCart, Package, X, Wallet, CheckCircle, RefreshCcw, Eye } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

// const API_URL = 'http://localhost:5000/api';

const getColor = (name) => {
  const n = name.toLowerCase();
  if (n.includes('blue') || n.includes('white')) return '#3b82f6';
  if (n.includes('red')) return '#ef4444';
  if (n.includes('yellow')) return '#eab308';
  if (n.includes('green')) return '#22c55e';
  if (n.includes('black')) return '#1f2937';
  if (n.includes('purple')) return '#9333ea';
  return '#94a3b8';
};

const Dashboard = ({ sales, products, fetchData, API_URL, role }) => {
  // [LOGIC] Active Sales විතරක් ගන්න
  const activeSales = sales.filter(sale => !sale.isDeleted && !sale.isArchived);
  
  // Batch History Data
  const [batches, setBatches] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  
  // Mobile Details View State
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  
  // Settlement State
  const [settlingDebt, setSettlingDebt] = useState(null);
  const [settlementAmount, setSettlementAmount] = useState('');

  // Pending Stock Requests State (Admin Only)
  const [pendingRequests, setPendingRequests] = useState([]);
  const [showPendingRequests, setShowPendingRequests] = useState(true);
  const [selectedRequests, setSelectedRequests] = useState([]); // For bulk actions

  // Fetch Batches
  const fetchBatches = async () => {
    try {
      const res = await axios.get(`${API_URL}/batches`);
      setBatches(res.data);
    } catch (error) { 
      console.error("Batch Error", error); 
    }
  };

  // Fetch Pending Stock Requests (Admin Only)
  const fetchPendingRequests = async () => {
    if (role !== 'admin') return;
    try {
      const res = await axios.get(`${API_URL}/stock-requests/pending`);
      setPendingRequests(res.data);
    } catch (error) {
      console.error("Pending Requests Error", error);
    }
  };

  useEffect(() => { 
    fetchBatches();
    fetchPendingRequests();
  }, [sales, role]); 

  // --- CALCULATIONS ---
  let totalSalesVal = 0;
  let totalCollected = 0;
  let totalDue = 0;

  activeSales.forEach(sale => {
    const total = sale.totalAmount || 0;
    const paid = sale.paidAmount !== undefined ? sale.paidAmount : (sale.status === 'Paid' ? total : 0);
    totalSalesVal += total;
    totalCollected += paid;
    totalDue += (total - paid);
  });

  const totalStock = products.reduce((sum, p) => sum + p.stockCount, 0);

  // Pie Chart Logic
  const pieDataMap = {};
  activeSales.forEach(sale => {
    sale.items.forEach(item => {
      const colorName = item.colorName || 'Unknown';
      const qty = parseInt(item.quantity) || 0; 
      pieDataMap[colorName] = (pieDataMap[colorName] || 0) + qty;
    });
  });
  const pieChartData = Object.keys(pieDataMap).map(key => ({ name: key, value: pieDataMap[key] }));
  
  const CustomTooltip = ({ active, payload }) => { 
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-100 shadow-lg rounded-lg">
          <p className="font-bold text-gray-700">{payload[0].name}</p>
          <p className="text-blue-600 font-medium">Sold: {payload[0].value}</p>
        </div>
      );
    } 
    return null;
  };

  // --- HANDLER: END BATCH ---
  const handleEndBatch = async () => {
    if (activeSales.length === 0) return alert("No active sales to archive!");
    if (confirm("⚠️ Are you sure you want to END this batch?\n\nThis will:\n1. Move all current sales to 'History'\n2. Reset Revenue to 0\n3. Start a fresh dashboard")) {
      try {
        await axios.post(`${API_URL}/batches/end`);
        alert("Batch Ended Successfully! 🎉");
        fetchData(); 
        fetchBatches();
      } catch (error) {
        alert("Failed to end batch");
      }
    }
  };

  // --- HANDLER: OPEN BATCH DETAILS (Mobile View) ---
  const handleOpenBatchDetails = (batch) => {
    setSelectedBatch(batch);
    setIsDetailsOpen(true);
  };

  // --- HANDLER: SETTLE DEBT ---
  const handleSettleDebt = async () => {
    if (!settlementAmount || parseFloat(settlementAmount) <= 0) {
      return alert("Please enter a valid amount");
    }

    const amount = parseFloat(settlementAmount);
    const debt = selectedBatch.customerDebts[settlingDebt.debtorIndex];

    if (amount > debt.balance) {
      return alert(`Amount cannot exceed debt balance (Rs. ${debt.balance})`);
    }

    try {
      await axios.post(`${API_URL}/batches/${selectedBatch._id}/settle`, {
        customerName: debt.customerName,
        amount: amount
      });
      
      alert("Payment Settled! ✅");
      setSettlingDebt(null);
      setSettlementAmount('');
      
      // Refresh batch data
      await fetchBatches();
      
      // Update selected batch with fresh data
      const updatedBatch = await axios.get(`${API_URL}/batches/${selectedBatch._id}`);
      setSelectedBatch(updatedBatch.data);
    } catch (error) {
      alert("Settlement failed. Please try again.");
      console.error(error);
    }
  };

  // --- HANDLER: APPROVE STOCK REQUEST ---
  const handleApproveRequest = async (requestId) => {
    if (!confirm("Approve this stock update request?")) return;

    try {
      await axios.put(`${API_URL}/stock-requests/${requestId}/approve`, {
        reviewedBy: 'Admin' // Should come from Clerk user data
      });
      alert("Stock update approved! ✅");
      await fetchPendingRequests();
      await fetchData(); // Refresh product data
    } catch (error) {
      alert("Failed to approve request");
      console.error(error);
    }
  };

  // --- HANDLER: REJECT STOCK REQUEST ---
  const handleRejectRequest = async (requestId) => {
    if (!confirm("Reject this stock update request?")) return;

    try {
      await axios.put(`${API_URL}/stock-requests/${requestId}/reject`, {
        reviewedBy: 'Admin' // Should come from Clerk user data
      });
      alert("Stock update request rejected");
      await fetchPendingRequests();
    } catch (error) {
      alert("Failed to reject request");
      console.error(error);
    }
  };

  // --- HANDLER: BULK APPROVE ---
  const handleBulkApprove = async () => {
    if (selectedRequests.length === 0) return alert("No requests selected");
    if (!confirm(`Approve ${selectedRequests.length} request(s)?`)) return;

    try {
      await Promise.all(
        selectedRequests.map(id => 
          axios.put(`${API_URL}/stock-requests/${id}/approve`, { reviewedBy: 'Admin' })
        )
      );
      alert(`${selectedRequests.length} request(s) approved! ✅`);
      setSelectedRequests([]);
      await fetchPendingRequests();
      await fetchData();
    } catch (error) {
      alert("Some requests failed to approve");
      console.error(error);
    }
  };

  // --- HANDLER: BULK REJECT ---
  const handleBulkReject = async () => {
    if (selectedRequests.length === 0) return alert("No requests selected");
    if (!confirm(`Reject ${selectedRequests.length} request(s)?`)) return;

    try {
      await Promise.all(
        selectedRequests.map(id => 
          axios.put(`${API_URL}/stock-requests/${id}/reject`, { reviewedBy: 'Admin' })
        )
      );
      alert(`${selectedRequests.length} request(s) rejected`);
      setSelectedRequests([]);
      await fetchPendingRequests();
    } catch (error) {
      alert("Some requests failed to reject");
      console.error(error);
    }
  };

  // --- HANDLER: TOGGLE REQUEST SELECTION ---
  const toggleRequestSelection = (requestId) => {
    setSelectedRequests(prev => 
      prev.includes(requestId) 
        ? prev.filter(id => id !== requestId)
        : [...prev, requestId]
    );
  };

  return (
    <div className="space-y-6">
      {/* PENDING STOCK REQUESTS - Admin Only */}
      {role === 'admin' && pendingRequests.length > 0 && showPendingRequests && (
        <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border-2 border-amber-200 rounded-2xl p-4 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Package size={20} className="text-amber-600"/>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">Pending Stock Requests</h3>
                <p className="text-xs text-slate-600">{pendingRequests.length} request{pendingRequests.length > 1 ? 's' : ''} awaiting approval</p>
              </div>
            </div>
            <button
              onClick={() => setShowPendingRequests(false)}
              className="p-2 hover:bg-amber-100 rounded-lg transition-all text-slate-600"
            >
              <X size={18}/>
            </button>
          </div>

          {/* Bulk Actions Bar */}
          {selectedRequests.length > 0 && (
            <div className="bg-white rounded-xl p-3 mb-3 border-2 border-blue-300 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-700">
                {selectedRequests.length} selected
              </span>
              <div className="flex gap-2">
                <button
                  onClick={handleBulkApprove}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95"
                >
                  Approve All
                </button>
                <button
                  onClick={handleBulkReject}
                  className="bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95"
                >
                  Reject All
                </button>
                <button
                  onClick={() => setSelectedRequests([])}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {pendingRequests.map((request) => (
              <div key={request._id} className="bg-white rounded-xl p-4 border border-amber-200 shadow-sm">
                <div className="flex flex-col gap-3">
                  {/* Checkbox + Product Info */}
                  <div className="flex gap-3">
                    {/* Selection Checkbox */}
                    <input
                      type="checkbox"
                      checked={selectedRequests.includes(request._id)}
                      onChange={() => toggleRequestSelection(request._id)}
                      className="w-5 h-5 rounded border-2 border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500 cursor-pointer flex-shrink-0 mt-1"
                    />
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <div 
                          className="w-4 h-4 rounded-full border-2 border-white shadow-sm" 
                          style={{ backgroundColor: getColor(request.colorName) }}
                        ></div>
                        <h4 className="font-bold text-slate-800 capitalize">{request.productName}</h4>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          request.requestType === 'add' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}>
                          {request.requestType === 'add' ? '+' : '-'}{request.quantity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mb-1">
                        <span className="font-semibold">Requested by:</span> {request.requestedBy}
                      </p>
                      <p className="text-xs text-slate-600 mb-2">
                        <span className="font-semibold">Stock change:</span> {request.currentStock} → {request.newStock} units
                      </p>
                      <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                        <p className="text-xs text-slate-500 font-semibold mb-1">Reason:</p>
                        <p className="text-xs text-slate-700">{request.reason}</p>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2">
                        Requested {new Date(request.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  
                  {/* Action Buttons - Mobile Optimized */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApproveRequest(request._id)}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 rounded-xl font-bold text-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 min-h-[48px]"
                    >
                      <CheckCircle size={16}/> Approve
                    </button>
                    <button
                      onClick={() => handleRejectRequest(request._id)}
                      className="flex-1 bg-white border-2 border-rose-300 text-rose-600 hover:bg-rose-50 px-4 py-3 rounded-xl font-bold text-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 min-h-[48px]"
                    >
                      <X size={16}/> Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Show collapsed notification if hidden */}
      {role === 'admin' && pendingRequests.length > 0 && !showPendingRequests && (
        <button
          onClick={() => setShowPendingRequests(true)}
          className="w-full bg-amber-100 border border-amber-300 rounded-xl p-3 text-sm font-bold text-amber-800 hover:bg-amber-200 transition-all flex items-center justify-center gap-2"
        >
          <Package size={16}/> {pendingRequests.length} Pending Stock Request{pendingRequests.length > 1 ? 's' : ''} - Click to Review
        </button>
      )}

      {/* MINIMALIST STATUS BAR - Professional Pill */}
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-full px-4 py-2 shadow-sm">
          <div className="relative">
            <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
            <div className="absolute inset-0 w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
          </div>
          <span className="text-sm font-medium text-slate-700">Live Batch Active</span>
        </div>
        <button 
          onClick={fetchData}
          className="p-2 hover:bg-slate-100 rounded-lg transition-all active:scale-95 text-slate-600"
          title="Refresh"
        >
          <RefreshCcw size={18}/>
        </button>
      </div>

      {/* PROFESSIONAL STATS GRID - Clean & Minimal */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Current Sales Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2 bg-blue-50 rounded-lg">
              <ShoppingCart size={20} className="text-blue-600"/>
            </div>
          </div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Current Sales</p>
          <h3 className="text-2xl font-bold text-slate-800">Rs. {totalSalesVal.toLocaleString()}</h3>
          <div className="mt-3 flex items-center gap-1.5">
            <div className="w-1 h-1 bg-emerald-500 rounded-full"></div>
            <span className="text-xs text-slate-500">Active batch</span>
          </div>
        </div>

        {/* Cash in Hand Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-emerald-500">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <CheckCircle size={20} className="text-emerald-600"/>
            </div>
          </div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Cash in Hand</p>
          <h3 className="text-2xl font-bold text-emerald-600">Rs. {totalCollected.toLocaleString()}</h3>
          <div className="mt-3 flex items-center gap-1.5">
            <div className="w-1 h-1 bg-emerald-500 rounded-full"></div>
            <span className="text-xs text-slate-500">Collected</span>
          </div>
        </div>

        {/* To Be Collected Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-rose-500">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2 bg-rose-50 rounded-lg">
              <Wallet size={20} className="text-rose-600"/>
            </div>
          </div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">To Be Collected</p>
          <h3 className="text-2xl font-bold text-rose-600">Rs. {totalDue.toLocaleString()}</h3>
          <div className="mt-3 flex items-center gap-1.5">
            <div className="w-1 h-1 bg-rose-500 rounded-full"></div>
            <span className="text-xs text-slate-500">Pending</span>
          </div>
        </div>

        {/* Transactions Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2 bg-slate-100 rounded-lg">
              <Package size={20} className="text-slate-600"/>
            </div>
          </div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Transactions</p>
          <h3 className="text-2xl font-bold text-slate-800">{activeSales.length}</h3>
          <div className="mt-3 flex items-center gap-1.5">
            <div className="w-1 h-1 bg-slate-400 rounded-full"></div>
            <span className="text-xs text-slate-500">Total sales</span>
          </div>
        </div>
      </div>

      {/* GHOST BUTTON ACTIONS - Minimal & Clean */}
      <div className="flex flex-wrap gap-3 items-center">
        {role === 'admin' && (
          <button 
            onClick={() => setShowHistory(!showHistory)} 
            className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-95 flex items-center gap-2 shadow-sm"
          >
            <Eye size={16}/>
            {showHistory ? 'Hide' : 'View'} Batch History
          </button>
        )}
        {role === 'admin' && (
          <button 
            onClick={handleEndBatch} 
            className="px-4 py-2.5 text-sm font-medium text-rose-600 bg-white border border-rose-200 rounded-xl hover:bg-rose-50 hover:border-rose-300 transition-all active:scale-95 flex items-center gap-2 shadow-sm"
          >
            <X size={16}/>
            End Batch
          </button>
        )}
      </div>

      {/* --- HISTORY VIEW (Admin Only) --- */}
      {role === 'admin' && showHistory && (
        <div className="bg-white p-4 md:p-6 rounded-xl shadow-md border border-blue-100 animation-fade-in mb-6">
          <h3 className="text-lg font-bold mb-4 text-gray-800 border-b pb-2">📦 Batch History (Past Records)</h3>
          
          {/* DESKTOP TABLE VIEW */}
          <div className="hidden md:block overflow-x-auto max-h-96 overflow-y-auto border border-gray-100 rounded-lg">
            <table className="w-full text-left text-sm relative">
              <thead className="bg-gray-100 text-gray-600 uppercase sticky top-0 z-10 shadow-sm">
                <tr>
                  <th className="p-3 bg-gray-100">Batch Name</th>
                  <th className="p-3 bg-gray-100">Period</th>
                  <th className="p-3 bg-gray-100">Item Breakdown</th>
                  <th className="p-3 bg-gray-100">Customer Debts</th>
                  <th className="p-3 bg-gray-100 text-right">Total Sales</th>
                  <th className="p-3 bg-gray-100 text-right">Collected</th>
                  <th className="p-3 bg-gray-100 text-right">Due</th>
                  <th className="p-3 bg-gray-100 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {batches.length === 0 ? 
                  <tr><td colSpan="8" className="p-8 text-center text-gray-400">No past batches found.</td></tr> : 
                  batches.map(b => (
                    <tr key={b._id} className="hover:bg-blue-50/50 transition-colors align-top">
                      <td className="p-3 font-bold text-gray-700">{b.batchName}</td>
                      <td className="p-3 text-gray-500 text-xs">
                        <div className="font-mono">{b.startDate}</div>
                        <div className="text-[10px] text-gray-400">to {b.endDate}</div>
                      </td>
                      
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {b.itemsSummary && Object.entries(b.itemsSummary).map(([color, qty]) => (
                            <span key={color} className="text-[10px] px-1.5 py-0.5 rounded border bg-white border-gray-200 text-gray-600 shadow-sm">
                              {color}: <b>{qty}</b>
                            </span>
                          ))}
                          {(!b.itemsSummary || Object.keys(b.itemsSummary).length === 0) && <span className="text-gray-400 text-xs">-</span>}
                        </div>
                      </td>

                      <td className="p-3">
                        {b.customerDebts && b.customerDebts.length > 0 ? (
                          <div className="space-y-1 max-w-xs">
                            {b.customerDebts.map((debt, idx) => (
                              <div key={idx} className="text-[11px] bg-red-50 border border-red-100 px-2 py-1 rounded">
                                <div className="font-bold text-gray-700">{debt.customerName}</div>
                                <div className="text-red-600 font-semibold">Owes: Rs. {debt.balance.toLocaleString()}</div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-green-600 text-xs font-semibold">✓ All Paid</span>
                        )}
                      </td>

                      <td className="p-3 text-right font-bold text-gray-800">Rs. {b.totalSales.toLocaleString()}</td>
                      <td className="p-3 text-right text-green-600 font-medium">Rs. {b.totalCollected.toLocaleString()}</td>
                      <td className="p-3 text-right text-red-500 font-medium">Rs. {b.totalDue.toLocaleString()}</td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => handleOpenBatchDetails(b)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-all active:scale-95"
                          title="View Details"
                        >
                          <Eye size={16}/>
                        </button>
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>

          {/* MOBILE CARD VIEW */}
          <div className="md:hidden space-y-3">
            {batches.length === 0 ? (
              <div className="text-center text-gray-400 py-8">No past batches found.</div>
            ) : (
              batches.map(b => (
                <div 
                  key={b._id}
                  onClick={() => handleOpenBatchDetails(b)}
                  className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm active:scale-98 transition-all"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-bold text-gray-800 text-base">{b.batchName}</h4>
                      <p className="text-xs text-gray-500">{b.startDate} to {b.endDate}</p>
                    </div>
                    <Eye size={20} className="text-blue-600"/>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2 text-center mb-3">
                    <div className="bg-gray-50 rounded-lg p-2">
                      <p className="text-[10px] text-gray-500 uppercase font-bold">Sales</p>
                      <p className="text-sm font-bold text-gray-800">Rs. {b.totalSales.toLocaleString()}</p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-2">
                      <p className="text-[10px] text-gray-500 uppercase font-bold">Collected</p>
                      <p className="text-sm font-bold text-green-600">Rs. {b.totalCollected.toLocaleString()}</p>
                    </div>
                    <div className="bg-red-50 rounded-lg p-2">
                      <p className="text-[10px] text-gray-500 uppercase font-bold">Due</p>
                      <p className="text-sm font-bold text-red-600">Rs. {b.totalDue.toLocaleString()}</p>
                    </div>
                  </div>

                  {b.customerDebts && b.customerDebts.length > 0 && (
                    <div className="flex items-center gap-1 text-xs">
                      <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full font-bold">
                        {b.customerDebts.length} Debtor{b.customerDebts.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* --- CHARTS (Stock & Pie) --- */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-4">
            <div>
              <p className="text-gray-500 text-sm">Total Stock Items</p>
              <h3 className="text-2xl font-bold text-gray-800">{totalStock} units</h3>
            </div>
            <div className="p-3 bg-blue-100 rounded-full text-blue-600"><Package size={24} /></div>
          </div>
          <div className="pt-4 border-t border-gray-100 space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
            {products.map(p => (
              <div key={p._id} className="flex items-center justify-between text-sm hover:bg-gray-50 p-1 rounded transition-colors">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full border border-gray-200" style={{ backgroundColor: getColor(p.colorName) }}></div>
                  <span className="text-gray-600 font-medium">{p.colorName}</span>
                </div>
                <span className={`font-bold ${p.stockCount < 5 ? 'text-red-500' : 'text-gray-800'}`}>{p.stockCount}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold mb-4 text-gray-700 text-center">Sales Distribution (Current Batch)</h3>
          <div className="h-64 w-full flex justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieChartData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none">
                  {pieChartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={getColor(entry.name)} />))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" height={36} iconType="circle"/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* --- MOBILE BATCH DETAILS OVERLAY --- */}
      {isDetailsOpen && selectedBatch && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/60 z-50 animate-fade-in"
            onClick={() => setIsDetailsOpen(false)}
          ></div>
          
          {/* Details Panel - Fixed Height with Scrollable Body */}
          <div className="fixed inset-0 z-50 flex items-end md:items-center md:justify-center pointer-events-none">
            <div className="bg-white w-full md:max-w-2xl md:rounded-2xl rounded-t-3xl h-[85vh] md:h-auto md:max-h-[85vh] flex flex-col shadow-2xl pointer-events-auto overflow-hidden">
              {/* Sticky Header - Fixed at Top */}
              <div className="flex-shrink-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white pt-3 pb-4 px-4 rounded-t-3xl md:rounded-t-2xl">
                <div className="w-12 h-1 bg-white/30 rounded-full mx-auto mb-3 md:hidden"></div>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-xl font-bold">{selectedBatch.batchName}</h3>
                    <p className="text-sm text-blue-100 mt-1">
                      {selectedBatch.startDate} to {selectedBatch.endDate}
                    </p>
                  </div>
                  <button 
                    onClick={() => setIsDetailsOpen(false)}
                    className="p-2 hover:bg-white/20 rounded-full transition-all active:scale-95 min-w-[44px] min-h-[44px] flex items-center justify-center"
                  >
                    <X size={24}/>
                  </button>
                </div>
              </div>

              {/* Scrollable Content - Takes Remaining Space */}
              <div className="flex-1 overflow-y-auto p-4 pb-24 md:pb-6 space-y-4 custom-scrollbar smooth-scroll">
                {/* Financial Summary Cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-gray-50 rounded-xl p-3 border border-gray-200">
                    <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Total Sales</p>
                    <p className="text-lg font-black text-gray-800">Rs. {selectedBatch.totalSales.toLocaleString()}</p>
                  </div>
                  <div className="bg-green-50 rounded-xl p-3 border border-green-200">
                    <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Collected</p>
                    <p className="text-lg font-black text-green-600">Rs. {selectedBatch.totalCollected.toLocaleString()}</p>
                  </div>
                  <div className="bg-red-50 rounded-xl p-3 border border-red-200">
                    <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Balance Due</p>
                    <p className="text-lg font-black text-red-600">Rs. {selectedBatch.totalDue.toLocaleString()}</p>
                  </div>
                </div>

                {/* Item Breakdown */}
                {selectedBatch.itemsSummary && Object.keys(selectedBatch.itemsSummary).length > 0 && (
                  <div className="bg-white rounded-xl p-4 border border-gray-200">
                    <h4 className="text-sm font-bold text-gray-700 uppercase mb-3 flex items-center gap-2">
                      <Package size={16} className="text-blue-600"/> Items Sold
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(selectedBatch.itemsSummary).map(([color, qty]) => (
                        <div 
                          key={color}
                          className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2"
                        >
                          <div 
                            className="w-4 h-4 rounded-full border-2 border-white shadow-sm" 
                            style={{ backgroundColor: getColor(color) }}
                          ></div>
                          <span className="text-sm font-medium text-gray-700 capitalize">{color}</span>
                          <span className="text-sm font-bold text-gray-900">×{qty}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Debtors List with Settlement */}
                <div className="bg-white rounded-xl p-4 border border-gray-200">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="text-sm font-bold text-gray-700 uppercase flex items-center gap-2">
                      <Wallet size={16} className="text-red-600"/> Customer Debts
                    </h4>
                    <button
                      onClick={async () => {
                        await fetchBatches();
                        const updatedBatch = batches.find(b => b._id === selectedBatch._id);
                        if (updatedBatch) setSelectedBatch(updatedBatch);
                      }}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-all active:scale-95 min-w-[44px] min-h-[44px] flex items-center justify-center"
                      title="Refresh"
                    >
                      <RefreshCcw size={16}/>
                    </button>
                  </div>

                  {selectedBatch.customerDebts && selectedBatch.customerDebts.length > 0 ? (
                    <div className="space-y-3">
                      {selectedBatch.customerDebts.map((debt, idx) => (
                        <div 
                          key={idx}
                          className="bg-red-50 border border-red-200 rounded-xl p-3"
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex-1">
                              <h5 className="font-bold text-gray-800 text-base">{debt.customerName}</h5>
                              <p className="text-sm text-red-600 font-semibold mt-1">
                                Owes: Rs. {debt.balance.toLocaleString()}
                              </p>
                            </div>
                            
                            {/* Settle Button */}
                            {settlingDebt?.debtorIndex !== idx && (
                              <button
                                onClick={() => setSettlingDebt({ batchId: selectedBatch._id, debtorIndex: idx })}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-xs font-bold transition-all active:scale-95 flex items-center gap-1 min-h-[44px]"
                              >
                                <Wallet size={14}/> Settle
                              </button>
                            )}
                          </div>

                          {/* Settlement Input (Inline) */}
                          {settlingDebt?.debtorIndex === idx && (
                            <div className="mt-3 pt-3 border-t border-red-300 space-y-2 animate-fade-in">
                              <label className="text-xs font-bold text-gray-700 block">Amount to Pay</label>
                              <input
                                type="number"
                                value={settlementAmount}
                                onChange={(e) => setSettlementAmount(e.target.value)}
                                className="w-full border-2 border-blue-400 bg-white p-3 rounded-xl text-right font-bold text-lg outline-none focus:ring-2 ring-blue-500 min-h-[48px]"
                                placeholder="0"
                                inputMode="decimal"
                                autoFocus
                              />
                              <div className="flex gap-2">
                                <button
                                  onClick={handleSettleDebt}
                                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-xl font-bold text-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 min-h-[48px]"
                                >
                                  <CheckCircle size={16}/> Confirm Payment
                                </button>
                                <button
                                  onClick={() => {
                                    setSettlingDebt(null);
                                    setSettlementAmount('');
                                  }}
                                  className="bg-gray-400 hover:bg-gray-500 text-white py-2.5 px-4 rounded-xl font-bold text-sm transition-all active:scale-95 min-h-[48px]"
                                >
                                  <X size={16}/>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <div className="inline-flex items-center gap-2 bg-green-50 text-green-700 px-4 py-2 rounded-full font-bold text-sm">
                        <CheckCircle size={16}/> All Debts Settled
                      </div>
                    </div>
                  )}
                </div>

                {/* Extra padding at bottom for mobile navigation */}
                <div className="h-4 md:hidden"></div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;