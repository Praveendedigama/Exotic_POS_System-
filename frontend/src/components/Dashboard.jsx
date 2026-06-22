import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShoppingCart, Package, X, Wallet, CheckCircle, RefreshCcw, Eye } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { getColor } from '../utils/colors';
import { useToast, useConfirm } from './ui/Feedback';

const Dashboard = ({ sales, products, fetchData, API_URL, role }) => {
  const toast = useToast();
  const confirm = useConfirm();

  const activeSales = sales.filter(sale => !sale.isDeleted && !sale.isArchived);

  const [batches, setBatches] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const [selectedBatch, setSelectedBatch] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const [settlingDebt, setSettlingDebt] = useState(null);
  const [settlementAmount, setSettlementAmount] = useState('');

  const [pendingRequests, setPendingRequests] = useState([]);
  const [showPendingRequests, setShowPendingRequests] = useState(true);
  const [selectedRequests, setSelectedRequests] = useState([]);

  const fetchBatches = async () => {
    try {
      const res = await axios.get(`${API_URL}/batches`);
      setBatches(res.data);
    } catch (error) {
      console.error("Batch Error", error);
    }
  };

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
        <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-lg">
          <p className="font-bold text-slate-700">{payload[0].name}</p>
          <p className="font-medium text-brand-600">Sold: {payload[0].value}</p>
        </div>
      );
    }
    return null;
  };

  const handleEndBatch = async () => {
    if (activeSales.length === 0) return toast.warning('No active sales to archive');
    const ok = await confirm({
      title: 'End this batch?',
      message: 'Moves all current sales to History, resets revenue to 0, and starts a fresh dashboard.',
      confirmText: 'End Batch',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await axios.post(`${API_URL}/batches/end`);
      toast.success('Batch ended successfully 🎉');
      fetchData();
      fetchBatches();
    } catch (error) {
      toast.error('Failed to end batch');
    }
  };

  const handleOpenBatchDetails = (batch) => {
    setSelectedBatch(batch);
    setIsDetailsOpen(true);
  };

  const handleSettleDebt = async () => {
    if (!settlementAmount || parseFloat(settlementAmount) <= 0) return toast.warning('Please enter a valid amount');
    const amount = parseFloat(settlementAmount);
    const debt = selectedBatch.customerDebts[settlingDebt.debtorIndex];
    if (amount > debt.balance) return toast.error(`Amount cannot exceed debt balance (Rs. ${debt.balance.toLocaleString()})`);

    try {
      await axios.post(`${API_URL}/batches/${selectedBatch._id}/settle`, {
        customerName: debt.customerName,
        amount: amount,
      });
      toast.success('Payment settled ✅');
      setSettlingDebt(null);
      setSettlementAmount('');
      await fetchBatches();
      const updatedBatch = await axios.get(`${API_URL}/batches/${selectedBatch._id}`);
      setSelectedBatch(updatedBatch.data);
    } catch (error) {
      toast.error('Settlement failed. Please try again.');
    }
  };

  const handleApproveRequest = async (requestId) => {
    const ok = await confirm({ title: 'Approve this stock request?', confirmText: 'Approve' });
    if (!ok) return;
    try {
      await axios.put(`${API_URL}/stock-requests/${requestId}/approve`, { reviewedBy: 'Admin' });
      toast.success('Stock update approved ✅');
      await fetchPendingRequests();
      await fetchData();
    } catch (error) {
      toast.error('Failed to approve request');
    }
  };

  const handleRejectRequest = async (requestId) => {
    const ok = await confirm({ title: 'Reject this stock request?', confirmText: 'Reject', tone: 'danger' });
    if (!ok) return;
    try {
      await axios.put(`${API_URL}/stock-requests/${requestId}/reject`, { reviewedBy: 'Admin' });
      toast.info('Stock request rejected');
      await fetchPendingRequests();
    } catch (error) {
      toast.error('Failed to reject request');
    }
  };

  const handleBulkApprove = async () => {
    if (selectedRequests.length === 0) return toast.warning('No requests selected');
    const ok = await confirm({ title: `Approve ${selectedRequests.length} request(s)?`, confirmText: 'Approve All' });
    if (!ok) return;
    try {
      await Promise.all(selectedRequests.map(id => axios.put(`${API_URL}/stock-requests/${id}/approve`, { reviewedBy: 'Admin' })));
      toast.success(`${selectedRequests.length} request(s) approved ✅`);
      setSelectedRequests([]);
      await fetchPendingRequests();
      await fetchData();
    } catch (error) {
      toast.error('Some requests failed to approve');
    }
  };

  const handleBulkReject = async () => {
    if (selectedRequests.length === 0) return toast.warning('No requests selected');
    const ok = await confirm({ title: `Reject ${selectedRequests.length} request(s)?`, confirmText: 'Reject All', tone: 'danger' });
    if (!ok) return;
    try {
      await Promise.all(selectedRequests.map(id => axios.put(`${API_URL}/stock-requests/${id}/reject`, { reviewedBy: 'Admin' })));
      toast.info(`${selectedRequests.length} request(s) rejected`);
      setSelectedRequests([]);
      await fetchPendingRequests();
    } catch (error) {
      toast.error('Some requests failed to reject');
    }
  };

  const toggleRequestSelection = (requestId) => {
    setSelectedRequests(prev => prev.includes(requestId) ? prev.filter(id => id !== requestId) : [...prev, requestId]);
  };

  const STAT_CARDS = [
    { label: 'Current Sales', value: `Rs. ${totalSalesVal.toLocaleString()}`, icon: ShoppingCart, tint: 'bg-brand-50 text-brand-600', accent: '', valueColor: 'text-slate-800', sub: 'Active batch' },
    { label: 'Cash in Hand', value: `Rs. ${totalCollected.toLocaleString()}`, icon: CheckCircle, tint: 'bg-emerald-50 text-emerald-600', accent: 'border-l-4 border-l-emerald-500', valueColor: 'text-emerald-600', sub: 'Collected' },
    { label: 'To Be Collected', value: `Rs. ${totalDue.toLocaleString()}`, icon: Wallet, tint: 'bg-rose-50 text-rose-600', accent: 'border-l-4 border-l-rose-500', valueColor: 'text-rose-600', sub: 'Pending' },
    { label: 'Transactions', value: activeSales.length, icon: Package, tint: 'bg-slate-100 text-slate-600', accent: '', valueColor: 'text-slate-800', sub: 'Total sales' },
  ];

  return (
    <div className="space-y-5">
      {/* PENDING STOCK REQUESTS - Admin Only */}
      {role === 'admin' && pendingRequests.length > 0 && showPendingRequests && (
        <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 p-4 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-amber-100 p-2"><Package size={20} className="text-amber-600" /></div>
              <div>
                <h3 className="text-base font-bold text-slate-800">Pending Stock Requests</h3>
                <p className="text-xs text-slate-600">{pendingRequests.length} awaiting approval</p>
              </div>
            </div>
            <button onClick={() => setShowPendingRequests(false)} className="rounded-lg p-2 text-slate-600 transition-all hover:bg-amber-100"><X size={18} /></button>
          </div>

          {selectedRequests.length > 0 && (
            <div className="mb-3 flex items-center justify-between rounded-xl border-2 border-brand-300 bg-white p-3">
              <span className="text-sm font-bold text-slate-700">{selectedRequests.length} selected</span>
              <div className="flex gap-2">
                <button onClick={handleBulkApprove} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-all hover:bg-emerald-700 active:scale-95">Approve All</button>
                <button onClick={handleBulkReject} className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition-all hover:bg-rose-700 active:scale-95">Reject All</button>
                <button onClick={() => setSelectedRequests([])} className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition-all hover:bg-slate-300 active:scale-95">Clear</button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {pendingRequests.map((request) => (
              <div key={request._id} className="rounded-2xl border border-amber-200 bg-white p-4 shadow-soft">
                <div className="flex flex-col gap-3">
                  <div className="flex gap-3">
                    <input
                      type="checkbox"
                      checked={selectedRequests.includes(request._id)}
                      onChange={() => toggleRequestSelection(request._id)}
                      className="mt-1 h-5 w-5 flex-shrink-0 cursor-pointer rounded border-2 border-slate-300 text-brand-600 focus:ring-2 focus:ring-brand-500"
                    />
                    <div className="flex-1">
                      <div className="mb-2 flex items-center gap-2">
                        <div className="h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: getColor(request.colorName) }} />
                        <h4 className="font-bold capitalize text-slate-800">{request.productName}</h4>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${request.requestType === 'add' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {request.requestType === 'add' ? '+' : '-'}{request.quantity}
                        </span>
                      </div>
                      <p className="mb-1 text-xs text-slate-600"><span className="font-semibold">By:</span> {request.requestedBy}</p>
                      <p className="mb-2 text-xs text-slate-600"><span className="font-semibold">Stock:</span> {request.currentStock} → {request.newStock} units</p>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                        <p className="mb-1 text-xs font-semibold text-slate-500">Reason:</p>
                        <p className="text-xs text-slate-700">{request.reason}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleApproveRequest(request._id)} className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition-all hover:bg-emerald-700 active:scale-95">
                      <CheckCircle size={16} /> Approve
                    </button>
                    <button onClick={() => handleRejectRequest(request._id)} className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-rose-300 bg-white px-4 py-3 text-sm font-bold text-rose-600 transition-all hover:bg-rose-50 active:scale-95">
                      <X size={16} /> Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {role === 'admin' && pendingRequests.length > 0 && !showPendingRequests && (
        <button onClick={() => setShowPendingRequests(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-100 p-3 text-sm font-bold text-amber-800 transition-all hover:bg-amber-200">
          <Package size={16} /> {pendingRequests.length} Pending Stock Request{pendingRequests.length > 1 ? 's' : ''} — Tap to Review
        </button>
      )}

      {/* STATUS BAR */}
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 shadow-soft">
          <div className="relative">
            <div className="h-2 w-2 rounded-full bg-emerald-500" />
            <div className="absolute inset-0 h-2 w-2 animate-ping rounded-full bg-emerald-500" />
          </div>
          <span className="text-sm font-semibold text-slate-700">Live Batch Active</span>
        </div>
        <button onClick={fetchData} className="rounded-lg p-2 text-slate-600 transition-all hover:bg-slate-100 active:scale-95" title="Refresh">
          <RefreshCcw size={18} />
        </button>
      </div>

      {/* STATS GRID — 2x2 on mobile */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {STAT_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`rounded-2xl border border-slate-100 bg-white p-4 shadow-card transition-shadow hover:shadow-md md:p-6 ${card.accent}`}>
              <div className={`mb-3 inline-flex rounded-xl p-2 ${card.tint}`}>
                <Icon size={20} />
              </div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{card.label}</p>
              <h3 className={`text-lg font-extrabold md:text-2xl ${card.valueColor}`}>{card.value}</h3>
              <p className="mt-2 text-xs text-slate-400">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* ACTIONS */}
      <div className="flex flex-wrap items-center gap-3">
        {role === 'admin' && (
          <button onClick={() => setShowHistory(!showHistory)} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-soft transition-all hover:bg-slate-50 active:scale-95">
            <Eye size={16} /> {showHistory ? 'Hide' : 'View'} Batch History
          </button>
        )}
        {role === 'admin' && (
          <button onClick={handleEndBatch} className="flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 shadow-soft transition-all hover:bg-rose-50 active:scale-95">
            <X size={16} /> End Batch
          </button>
        )}
      </div>

      {/* --- HISTORY VIEW (Admin Only) --- */}
      {role === 'admin' && showHistory && (
        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card md:p-6">
          <h3 className="mb-4 border-b border-slate-100 pb-2 text-lg font-bold text-slate-800">📦 Batch History</h3>

          {/* DESKTOP TABLE VIEW */}
          <div className="hidden max-h-96 overflow-y-auto overflow-x-auto rounded-lg border border-slate-100 md:block">
            <table className="relative w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100 uppercase text-slate-600 shadow-sm">
                <tr>
                  <th className="bg-slate-100 p-3">Batch</th>
                  <th className="bg-slate-100 p-3">Period</th>
                  <th className="bg-slate-100 p-3">Items</th>
                  <th className="bg-slate-100 p-3">Debts</th>
                  <th className="bg-slate-100 p-3 text-right">Sales</th>
                  <th className="bg-slate-100 p-3 text-right">Collected</th>
                  <th className="bg-slate-100 p-3 text-right">Due</th>
                  <th className="bg-slate-100 p-3 text-center">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.length === 0 ? (
                  <tr><td colSpan="8" className="p-8 text-center text-slate-400">No past batches found.</td></tr>
                ) : (
                  batches.map(b => (
                    <tr key={b._id} className="align-top transition-colors hover:bg-brand-50/50">
                      <td className="p-3 font-bold text-slate-700">{b.batchName}</td>
                      <td className="p-3 text-xs text-slate-500">
                        <div className="font-mono">{b.startDate}</div>
                        <div className="text-[10px] text-slate-400">to {b.endDate}</div>
                      </td>
                      <td className="p-3">
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {b.itemsSummary && Object.entries(b.itemsSummary).map(([color, qty]) => (
                            <span key={color} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-600 shadow-sm">{color}: <b>{qty}</b></span>
                          ))}
                          {(!b.itemsSummary || Object.keys(b.itemsSummary).length === 0) && <span className="text-xs text-slate-400">-</span>}
                        </div>
                      </td>
                      <td className="p-3">
                        {b.customerDebts && b.customerDebts.length > 0 ? (
                          <div className="max-w-xs space-y-1">
                            {b.customerDebts.map((debt, idx) => (
                              <div key={idx} className="rounded border border-rose-100 bg-rose-50 px-2 py-1 text-[11px]">
                                <div className="font-bold text-slate-700">{debt.customerName}</div>
                                <div className="font-semibold text-rose-600">Owes: Rs. {debt.balance.toLocaleString()}</div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-600">✓ All Paid</span>
                        )}
                      </td>
                      <td className="p-3 text-right font-bold text-slate-800">Rs. {b.totalSales.toLocaleString()}</td>
                      <td className="p-3 text-right font-medium text-emerald-600">Rs. {b.totalCollected.toLocaleString()}</td>
                      <td className="p-3 text-right font-medium text-rose-500">Rs. {b.totalDue.toLocaleString()}</td>
                      <td className="p-3 text-center">
                        <button onClick={() => handleOpenBatchDetails(b)} className="rounded-lg p-2 text-brand-600 transition-all hover:bg-brand-50 active:scale-95"><Eye size={16} /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARD VIEW */}
          <div className="space-y-3 md:hidden">
            {batches.length === 0 ? (
              <div className="py-8 text-center text-slate-400">No past batches found.</div>
            ) : (
              batches.map(b => (
                <div key={b._id} onClick={() => handleOpenBatchDetails(b)} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-soft transition-all active:scale-[0.98]">
                  <div className="mb-3 flex items-start justify-between">
                    <div>
                      <h4 className="text-base font-bold text-slate-800">{b.batchName}</h4>
                      <p className="text-xs text-slate-500">{b.startDate} → {b.endDate}</p>
                    </div>
                    <Eye size={20} className="text-brand-600" />
                  </div>
                  <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-slate-50 p-2">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Sales</p>
                      <p className="text-sm font-bold text-slate-800">Rs. {b.totalSales.toLocaleString()}</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-2">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Got</p>
                      <p className="text-sm font-bold text-emerald-600">Rs. {b.totalCollected.toLocaleString()}</p>
                    </div>
                    <div className="rounded-xl bg-rose-50 p-2">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Due</p>
                      <p className="text-sm font-bold text-rose-600">Rs. {b.totalDue.toLocaleString()}</p>
                    </div>
                  </div>
                  {b.customerDebts && b.customerDebts.length > 0 && (
                    <span className="rounded-full bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">
                      {b.customerDebts.length} Debtor{b.customerDebts.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* --- CHARTS --- */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Total Stock</p>
              <h3 className="text-2xl font-bold text-slate-800">{totalStock} units</h3>
            </div>
            <div className="rounded-full bg-brand-100 p-3 text-brand-600"><Package size={24} /></div>
          </div>
          <div className="custom-scrollbar max-h-48 space-y-2 overflow-y-auto border-t border-slate-100 pt-4">
            {products.map(p => (
              <div key={p._id} className="flex items-center justify-between rounded p-1 text-sm transition-colors hover:bg-slate-50">
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded-full ring-1 ring-slate-200" style={{ backgroundColor: getColor(p.colorName) }} />
                  <span className="font-medium text-slate-600">{p.colorName}</span>
                </div>
                <span className={`font-bold ${p.stockCount < 5 ? 'text-rose-500' : 'text-slate-800'}`}>{p.stockCount}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card md:col-span-2">
          <h3 className="mb-4 text-center text-lg font-semibold text-slate-700">Sales Distribution (Current Batch)</h3>
          <div className="flex h-64 w-full justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieChartData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none">
                  {pieChartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={getColor(entry.name)} />))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* --- BATCH DETAILS OVERLAY --- */}
      {isDetailsOpen && selectedBatch && (
        <>
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm animate-fade-in" onClick={() => setIsDetailsOpen(false)} />
          <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center md:items-center">
            <div className="pointer-events-auto flex h-[88vh] w-full flex-col overflow-hidden rounded-t-4xl bg-white shadow-sheet animate-slide-up md:h-auto md:max-h-[85vh] md:max-w-2xl md:rounded-3xl md:animate-scale-in">
              {/* Header */}
              <div className="flex-shrink-0 rounded-t-4xl bg-brand-gradient px-4 pb-4 pt-2.5 text-white md:rounded-t-3xl">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/30 md:hidden" />
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-xl font-bold">{selectedBatch.batchName}</h3>
                    <p className="text-sm text-white/80">{selectedBatch.startDate} → {selectedBatch.endDate}</p>
                  </div>
                  <button onClick={() => setIsDetailsOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full transition-all hover:bg-white/20 active:scale-90"><X size={22} /></button>
                </div>
              </div>

              {/* Body */}
              <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-4 pb-8">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p className="mb-1 text-[10px] font-bold uppercase text-slate-500">Total Sales</p>
                    <p className="text-lg font-black text-slate-800">Rs. {selectedBatch.totalSales.toLocaleString()}</p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
                    <p className="mb-1 text-[10px] font-bold uppercase text-slate-500">Collected</p>
                    <p className="text-lg font-black text-emerald-600">Rs. {selectedBatch.totalCollected.toLocaleString()}</p>
                  </div>
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
                    <p className="mb-1 text-[10px] font-bold uppercase text-slate-500">Due</p>
                    <p className="text-lg font-black text-rose-600">Rs. {selectedBatch.totalDue.toLocaleString()}</p>
                  </div>
                </div>

                {selectedBatch.itemsSummary && Object.keys(selectedBatch.itemsSummary).length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase text-slate-700">
                      <Package size={16} className="text-brand-600" /> Items Sold
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(selectedBatch.itemsSummary).map(([color, qty]) => (
                        <div key={color} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                          <div className="h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: getColor(color) }} />
                          <span className="text-sm font-medium capitalize text-slate-700">{color}</span>
                          <span className="text-sm font-bold text-slate-900">×{qty}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="flex items-center gap-2 text-sm font-bold uppercase text-slate-700">
                      <Wallet size={16} className="text-rose-600" /> Customer Debts
                    </h4>
                    <button
                      onClick={async () => {
                        await fetchBatches();
                        const updatedBatch = batches.find(b => b._id === selectedBatch._id);
                        if (updatedBatch) setSelectedBatch(updatedBatch);
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-brand-600 transition-all hover:bg-brand-50 active:scale-95"
                      title="Refresh"
                    >
                      <RefreshCcw size={16} />
                    </button>
                  </div>

                  {selectedBatch.customerDebts && selectedBatch.customerDebts.length > 0 ? (
                    <div className="space-y-3">
                      {selectedBatch.customerDebts.map((debt, idx) => (
                        <div key={idx} className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h5 className="text-base font-bold text-slate-800">{debt.customerName}</h5>
                              <p className="mt-1 text-sm font-semibold text-rose-600">Owes: Rs. {debt.balance.toLocaleString()}</p>
                            </div>
                            {settlingDebt?.debtorIndex !== idx && (
                              <button onClick={() => setSettlingDebt({ batchId: selectedBatch._id, debtorIndex: idx })} className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white transition-all hover:bg-brand-700 active:scale-95">
                                <Wallet size={14} /> Settle
                              </button>
                            )}
                          </div>

                          {settlingDebt?.debtorIndex === idx && (
                            <div className="mt-3 space-y-2 border-t border-rose-300 pt-3 animate-fade-in">
                              <label className="block text-xs font-bold text-slate-700">Amount to Pay</label>
                              <input
                                type="number"
                                value={settlementAmount}
                                onChange={(e) => setSettlementAmount(e.target.value)}
                                className="w-full rounded-xl border-2 border-brand-400 bg-white p-3 text-right text-lg font-bold outline-none focus:ring-4 focus:ring-brand-100"
                                placeholder="0"
                                inputMode="decimal"
                                autoFocus
                              />
                              <div className="flex gap-2">
                                <button onClick={handleSettleDebt} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white transition-all hover:bg-emerald-700 active:scale-95">
                                  <CheckCircle size={16} /> Confirm
                                </button>
                                <button onClick={() => { setSettlingDebt(null); setSettlementAmount(''); }} className="rounded-xl bg-slate-400 px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-slate-500 active:scale-95">
                                  <X size={16} />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-6 text-center">
                      <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700">
                        <CheckCircle size={16} /> All Debts Settled
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
