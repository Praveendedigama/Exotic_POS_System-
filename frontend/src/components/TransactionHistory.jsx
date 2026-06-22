import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Trash2, FileText, Info, Wallet, X, CheckCircle, Edit3, Calendar, ChevronDown, ChevronUp, AlertTriangle, Package, Clock, Search } from 'lucide-react';
import { useUser } from "@clerk/clerk-react";
import { getColor } from '../utils/colors';
import { useToast, useConfirm } from './ui/Feedback';

const STATUS_STYLES = {
  Paid: 'bg-emerald-100 text-emerald-700',
  Credit: 'bg-rose-100 text-rose-700',
  Partial: 'bg-amber-100 text-amber-700',
};

const TransactionHistory = ({ sales, fetchData, API_URL, role }) => {
  const { user } = useUser();
  const toast = useToast();
  const confirm = useConfirm();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchName, setSearchName] = useState('');
  const [showBin, setShowBin] = useState(false);

  // --- MODALS STATE ---
  const [isRepayModalOpen, setRepayModalOpen] = useState(false);
  const [isDetailsModalOpen, setDetailsModalOpen] = useState(false);
  const [isDeletionModalOpen, setDeletionModalOpen] = useState(false);
  const [isAdminReviewOpen, setAdminReviewOpen] = useState(false);

  const [selectedSale, setSelectedSale] = useState(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [noteText, setNoteText] = useState('');
  const [deletionReason, setDeletionReason] = useState('');

  // --- DELETION REQUESTS STATE ---
  const [pendingDeletions, setPendingDeletions] = useState([]);
  const [myDeletionRequests, setMyDeletionRequests] = useState([]);

  // --- MOBILE CARD EXPANSION STATE ---
  const [expandedId, setExpandedId] = useState(null);

  const fetchPendingDeletions = async () => {
    if (role !== 'admin') return;
    try {
      const res = await axios.get(`${API_URL}/deletion-requests/pending`);
      setPendingDeletions(res.data);
    } catch (error) {
      console.error("Failed to fetch deletion requests", error);
    }
  };

  const fetchMyDeletionRequests = async () => {
    if (role !== 'staff') return;
    try {
      const username = user?.fullName || user?.username || 'Staff User';
      const res = await axios.get(`${API_URL}/deletion-requests/my/${encodeURIComponent(username)}`);
      setMyDeletionRequests(res.data);
    } catch (error) {
      console.error("Failed to fetch my deletion requests", error);
    }
  };

  useEffect(() => {
    if (role === 'admin') {
      fetchPendingDeletions();
    } else if (role === 'staff') {
      fetchMyDeletionRequests();
    }
  }, [role, user]);

  // Filter Logic
  const filteredSales = useMemo(() => sales
    .filter(sale => {
      if (showBin) {
        if (!sale.isDeleted) return false;
      } else {
        if (sale.isDeleted || sale.isArchived) return false;
      }
      if (role !== 'admin') {
        const saleDate = new Date(sale.date);
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        sevenDaysAgo.setHours(0, 0, 0, 0);
        saleDate.setHours(0, 0, 0, 0);
        if (saleDate < sevenDaysAgo) return false;
      }
      const saleDate = new Date(sale.date);
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(endDate) : null;
      const dateMatch = (!start || saleDate >= start) && (!end || saleDate <= end);
      const statusMatch = filterStatus === 'All' || sale.status === filterStatus;
      const nameMatch = !searchName.trim() || sale.customerName?.toLowerCase().includes(searchName.trim().toLowerCase());
      return dateMatch && statusMatch && nameMatch;
    })
    .sort((a, b) => {
      const dateDiff = new Date(b.date) - new Date(a.date);
      if (dateDiff === 0) {
        if (a.createdAt && b.createdAt) return new Date(b.createdAt) - new Date(a.createdAt);
        return b._id > a._id ? 1 : -1;
      }
      return dateDiff;
    }), [sales, showBin, role, startDate, endDate, filterStatus, searchName]);

  const openDeletionModal = async (sale) => {
    setSelectedSale(sale);
    setDeletionReason('');
    if (role === 'admin') {
      // Admin: single strong confirmation, then immediate delete
      const totalUnits = sale.items.reduce((sum, i) => sum + (i.quantity || i.qty || 0), 0);
      const ok = await confirm({
        title: 'Delete this transaction?',
        message: `${sale.customerName} • Rs. ${sale.totalAmount.toLocaleString()}\n\nThis returns ${totalUnits} units to stock and adjusts batch totals. This cannot be undone.`,
        confirmText: 'Delete Now',
        tone: 'danger',
      });
      if (ok) handleAdminDirectDelete(sale);
    } else {
      setDeletionModalOpen(true);
    }
  };

  // Admin: Direct delete with stock reversal
  const handleAdminDirectDelete = async (sale) => {
    const target = sale || selectedSale;
    if (!target) return;
    try {
      const username = user?.fullName || user?.username || 'Admin';
      const requestRes = await axios.post(`${API_URL}/deletion-requests`, {
        transactionId: target._id,
        requestedBy: username,
        reason: 'Admin direct deletion - immediate action',
      });
      const approveRes = await axios.put(`${API_URL}/deletion-requests/${requestRes.data.request._id}/approve`, {
        reviewedBy: username,
      });
      toast.success(`Transaction deleted • ${approveRes.data.stockUpdates.length} item(s) returned to stock`, { title: 'Deleted ✅' });
      setSelectedSale(null);
      fetchData();
      fetchPendingDeletions();
    } catch (error) {
      toast.error('Failed to delete transaction. Please try again.');
    }
  };

  const handleSubmitDeletionRequest = async () => {
    if (!deletionReason || deletionReason.trim().length < 15) {
      return toast.warning('Please provide a detailed reason (min 15 characters)');
    }
    try {
      const username = user?.fullName || user?.username || 'Staff User';
      await axios.post(`${API_URL}/deletion-requests`, {
        transactionId: selectedSale._id,
        requestedBy: username,
        reason: deletionReason,
      });
      toast.success('Request sent to admin. Stock reverses only if approved.', { title: 'Submitted ✅' });
      setDeletionModalOpen(false);
      setDeletionReason('');
      setSelectedSale(null);
      fetchMyDeletionRequests();
    } catch (error) {
      toast.error('Failed to submit deletion request');
    }
  };

  const hasPendingDeletionRequest = (transactionId) =>
    myDeletionRequests.some(req => req.transactionId === transactionId && req.status === 'pending');

  const handleApproveDeletion = async (request) => {
    const units = request.items.reduce((sum, i) => sum + (i.quantity || i.qty), 0);
    const ok = await confirm({
      title: 'Approve deletion?',
      message: `Returns ${units} units to stock and adjusts batch totals.`,
      confirmText: 'Approve',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const res = await axios.put(`${API_URL}/deletion-requests/${request._id}/approve`, {
        reviewedBy: user?.fullName || user?.username || 'Admin',
      });
      toast.success(`Approved • ${res.data.stockUpdates.length} item(s) returned to stock`);
      fetchPendingDeletions();
      fetchData();
      setAdminReviewOpen(false);
    } catch (error) {
      toast.error('Failed to approve deletion');
    }
  };

  const handleRejectDeletion = async (request) => {
    const ok = await confirm({ title: 'Reject this request?', confirmText: 'Reject', tone: 'danger' });
    if (!ok) return;
    try {
      await axios.put(`${API_URL}/deletion-requests/${request._id}/reject`, {
        reviewedBy: user?.fullName || user?.username || 'Admin',
      });
      toast.info('Deletion request rejected');
      fetchPendingDeletions();
      setAdminReviewOpen(false);
    } catch (error) {
      toast.error('Failed to reject deletion');
    }
  };

  const openRepayModal = (sale) => {
    setSelectedSale(sale);
    setRepayAmount('');
    setRepayModalOpen(true);
  };

  const openDetailsModal = (sale) => {
    setSelectedSale(sale);
    setNoteText(sale.note || "");
    setDetailsModalOpen(true);
  };

  const handleRepaySubmit = async () => {
    if (!repayAmount || parseFloat(repayAmount) <= 0) return toast.warning('Enter a valid amount');
    const balance = selectedSale.totalAmount - selectedSale.paidAmount;
    if (parseFloat(repayAmount) > balance) return toast.error(`Cannot pay more than the due amount (Rs. ${balance.toLocaleString()})`);
    try {
      await axios.put(`${API_URL}/transactions/${selectedSale._id}/repay`, { amount: parseFloat(repayAmount) });
      toast.success('Payment recorded');
      setRepayModalOpen(false);
      fetchData();
    } catch (error) {
      toast.error('Update failed');
    }
  };

  const handleSaveNote = async () => {
    try {
      await axios.put(`${API_URL}/transactions/${selectedSale._id}/note`, { note: noteText });
      toast.success('Note updated 📝');
      setDetailsModalOpen(false);
      fetchData();
    } catch (error) {
      toast.error('Failed to update note');
    }
  };

  return (
    <div className="space-y-4">
      {/* ADMIN REVIEW PANEL - Pending Deletion Requests */}
      {role === 'admin' && pendingDeletions.length > 0 && !showBin && (
        <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle size={20} className="text-amber-600" />
              <h3 className="text-base font-bold text-amber-800">Pending Deletion Requests</h3>
              <span className="rounded-full bg-amber-600 px-2 py-0.5 text-xs font-bold text-white">{pendingDeletions.length}</span>
            </div>
            <button onClick={() => setAdminReviewOpen(!isAdminReviewOpen)} className="text-sm font-bold text-amber-700 hover:text-amber-900">
              {isAdminReviewOpen ? 'Hide' : 'Review'}
            </button>
          </div>

          {isAdminReviewOpen && (
            <div className="space-y-3">
              {pendingDeletions.map((req) => {
                const totalUnits = req.items.reduce((sum, i) => sum + (i.quantity || i.qty || 0), 0);
                return (
                  <div key={req._id} className="rounded-2xl border border-amber-200 bg-white p-4 shadow-soft">
                    <div className="mb-3 flex items-start justify-between">
                      <div>
                        <h4 className="font-bold text-slate-800">{req.customerName}</h4>
                        <p className="text-xs text-slate-500">Date: {req.transactionDate}</p>
                        <p className="text-xs text-slate-500">By: {req.requestedBy}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-slate-700">Rs. {req.totalAmount.toLocaleString()}</p>
                        <p className="text-xs text-slate-500">Paid: Rs. {req.paidAmount.toLocaleString()}</p>
                      </div>
                    </div>

                    <div className="mb-3 rounded-xl border border-brand-100 bg-brand-50 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <Package size={14} className="text-brand-600" />
                        <p className="text-xs font-bold uppercase text-brand-700">Stock Reversal Preview</p>
                      </div>
                      <div className="space-y-1">
                        {req.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1.5 capitalize text-slate-700">
                              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getColor(item.colorName) }} />
                              {item.colorName}
                            </span>
                            <span className="font-semibold text-emerald-600">+{item.quantity || item.qty} units</span>
                          </div>
                        ))}
                      </div>
                      <p className="mt-2 border-t border-brand-200 pt-2 text-xs font-bold text-brand-700">
                        Total: {totalUnits} units returned to stock
                      </p>
                    </div>

                    <div className="mb-3 rounded-xl bg-slate-50 p-3">
                      <p className="mb-1 text-xs font-bold uppercase text-slate-500">Reason</p>
                      <p className="text-sm text-slate-700">{req.reason}</p>
                    </div>

                    <div className="flex gap-2">
                      <button onClick={() => handleApproveDeletion(req)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-emerald-700 active:scale-95">
                        <CheckCircle size={16} /> Approve &amp; Reverse
                      </button>
                      <button onClick={() => handleRejectDeletion(req)} className="rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-rose-600 active:scale-95">
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card">
        {/* --- HEADER & FILTERS --- */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-bold text-slate-800">{showBin ? 'Recycle Bin 🗑️' : 'Transactions'}</h3>
            <button
              onClick={() => setShowBin(!showBin)}
              className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition-colors ${showBin ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-300 bg-white text-slate-500 hover:bg-slate-100'}`}
            >
              {showBin ? <><FileText size={12} /> Active</> : <><Trash2 size={12} /> Bin</>}
            </button>
            {role === 'staff' && myDeletionRequests.filter(r => r.status === 'pending').length > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-700">
                <Clock size={12} /> {myDeletionRequests.filter(r => r.status === 'pending').length} Pending
              </span>
            )}
          </div>

          {!showBin && (
            <div className="flex flex-col gap-2">
              {/* Search */}
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  placeholder="Search by customer…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
                />
              </div>
              {/* Date + status filters */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2">
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-32 rounded-lg border border-slate-200 bg-white p-1.5 text-sm" />
                <span className="text-slate-400">–</span>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-32 rounded-lg border border-slate-200 bg-white p-1.5 text-sm" />
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="rounded-lg border border-slate-200 bg-white p-1.5 text-sm">
                  <option value="All">All</option>
                  <option value="Paid">Paid</option>
                  <option value="Credit">Credit</option>
                  <option value="Partial">Partial</option>
                </select>
                <button onClick={() => { setStartDate(''); setEndDate(''); setFilterStatus('All'); setSearchName(''); }} className="text-xs font-bold text-brand-600 hover:underline">Clear</button>
              </div>
            </div>
          )}
        </div>

        {/* --- TABLE (DESKTOP ONLY) --- */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full whitespace-nowrap text-left">
            <thead className="border-b bg-slate-50 text-sm uppercase text-slate-500">
              <tr>
                <th className="p-4">Date</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Items</th>
                <th className="p-4">Total</th>
                <th className="p-4">Paid</th>
                <th className="p-4">Balance</th>
                <th className="p-4">Status</th>
                {!showBin && <th className="p-4 text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="text-sm">
              {filteredSales.length === 0 ? (
                <tr><td colSpan="8" className="p-8 text-center text-slate-400">No records found.</td></tr>
              ) : (
                filteredSales.map((sale) => {
                  const balance = sale.totalAmount - (sale.paidAmount || 0);
                  return (
                    <tr key={sale._id} className={`border-b transition-colors hover:bg-slate-50 ${sale.isDeleted ? 'bg-rose-50' : ''}`}>
                      <td className="p-4 text-slate-600">{sale.date}</td>
                      <td className="p-4 font-medium text-slate-800">{sale.customerName}</td>
                      <td className="max-w-xs truncate p-4 text-slate-600" title={sale.items.map(i => `${i.colorName} x${i.quantity || i.qty}`).join(', ')}>{sale.items.map(i => `${i.colorName} x${i.quantity || i.qty}`).join(', ')}</td>
                      <td className="p-4 font-bold">Rs. {sale.totalAmount.toLocaleString()}</td>
                      <td className="p-4 text-emerald-600">Rs. {(sale.paidAmount || 0).toLocaleString()}</td>
                      <td className="p-4 font-semibold text-rose-500">{balance > 0 ? `Rs. ${balance.toLocaleString()}` : '-'}</td>
                      <td className="p-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[sale.status] || 'bg-slate-100 text-slate-600'}`}>{sale.status}</span>
                      </td>
                      {!showBin && (
                        <td className="flex items-center justify-center gap-2 p-4">
                          <button onClick={() => openDetailsModal(sale)} className={`flex items-center gap-1 rounded-lg border p-2 transition-colors ${sale.note ? 'border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100' : 'border-slate-200 text-slate-400 hover:bg-slate-50'}`} title="Details / Note">
                            <Edit3 size={16} />
                          </button>
                          {balance > 0 && (
                            <button onClick={() => openRepayModal(sale)} className="flex items-center gap-1 rounded-lg border border-brand-100 p-2 text-brand-500 transition-colors hover:bg-brand-50" title="Add Payment">
                              <Wallet size={16} /> <span className="text-xs font-bold">Pay</span>
                            </button>
                          )}
                          {(role === 'admin' || role === 'staff') && (
                            hasPendingDeletionRequest(sale._id) ? (
                              <button disabled className="flex cursor-not-allowed items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-500" title="Pending">
                                <Clock size={16} /><span className="text-xs font-bold">Pending</span>
                              </button>
                            ) : role === 'admin' ? (
                              <button onClick={() => openDeletionModal(sale)} className="rounded-lg bg-rose-600 p-2 text-white shadow-sm transition-colors hover:bg-rose-700" title="Delete">
                                <Trash2 size={16} />
                              </button>
                            ) : (
                              <button onClick={() => openDeletionModal(sale)} className="rounded-lg border-2 border-amber-400 p-2 text-amber-700 transition-colors hover:bg-amber-50" title="Request Deletion">
                                <Trash2 size={16} />
                              </button>
                            )
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* --- MOBILE CARD VIEW --- */}
        <div className="block space-y-2.5 p-3 md:hidden">
          {filteredSales.length === 0 ? (
            <div className="py-10 text-center text-slate-400">No records found.</div>
          ) : (
            filteredSales.map((sale) => {
              const balance = sale.totalAmount - (sale.paidAmount || 0);
              const isExpanded = expandedId === sale._id;
              return (
                <div key={sale._id} className={`rounded-2xl border shadow-soft transition-all ${sale.isDeleted ? 'border-rose-200 bg-rose-50' : 'border-slate-100 bg-white'}`}>
                  <div onClick={() => setExpandedId(isExpanded ? null : sale._id)} className="cursor-pointer p-4">
                    <div className="mb-2 flex items-start justify-between">
                      <div className="min-w-0">
                        <h4 className="truncate text-base font-bold text-slate-800">{sale.customerName}</h4>
                        <p className="text-xs text-slate-500">{sale.date}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[sale.status] || 'bg-slate-100 text-slate-600'}`}>{sale.status}</span>
                        {isExpanded ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex -space-x-1.5">
                        {sale.items.slice(0, 5).map((item, idx) => (
                          <span key={idx} className="h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: getColor(item.colorName) }} />
                        ))}
                        {sale.items.length > 5 && <span className="flex h-4 items-center pl-2 text-[10px] font-bold text-slate-400">+{sale.items.length - 5}</span>}
                      </div>
                      <span className="text-lg font-extrabold text-slate-800">Rs. {sale.totalAmount.toLocaleString()}</span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="space-y-3 border-t border-slate-100 px-4 pb-4 pt-3 animate-fade-in">
                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Items</label>
                        <div className="space-y-1 rounded-xl bg-slate-50 p-2.5 text-sm text-slate-700">
                          {sale.items.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between py-0.5">
                              <span className="flex items-center gap-2 capitalize">
                                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getColor(item.colorName) }} />
                                {item.colorName}
                              </span>
                              <span className="font-semibold">×{item.quantity || item.qty}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-xl bg-emerald-50 p-2.5">
                          <label className="block text-[10px] font-bold uppercase text-slate-500">Paid</label>
                          <span className="font-bold text-emerald-600">Rs. {(sale.paidAmount || 0).toLocaleString()}</span>
                        </div>
                        <div className="rounded-xl bg-rose-50 p-2.5">
                          <label className="block text-[10px] font-bold uppercase text-slate-500">Balance</label>
                          <span className="font-bold text-rose-500">{balance > 0 ? `Rs. ${balance.toLocaleString()}` : '-'}</span>
                        </div>
                      </div>

                      {sale.note && (
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Note</label>
                          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-sm text-slate-700">{sale.note}</div>
                        </div>
                      )}

                      {!showBin && (
                        <div className="flex gap-2 pt-1">
                          <button onClick={() => openDetailsModal(sale)} className={`flex flex-1 items-center justify-center gap-1 rounded-xl border py-2.5 text-sm font-bold transition-colors ${sale.note ? 'border-amber-200 bg-amber-50 text-amber-600' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                            <Edit3 size={14} /> Details
                          </button>
                          {balance > 0 && (
                            <button onClick={() => openRepayModal(sale)} className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-brand-200 bg-brand-50 py-2.5 text-sm font-bold text-brand-600 active:scale-95">
                              <Wallet size={14} /> Pay
                            </button>
                          )}
                          {(role === 'admin' || role === 'staff') && (
                            hasPendingDeletionRequest(sale._id) ? (
                              <button disabled className="flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-600">
                                <Clock size={14} /> Pending
                              </button>
                            ) : role === 'admin' ? (
                              <button onClick={() => openDeletionModal(sale)} className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2.5 text-sm font-bold text-white active:scale-95">
                                <Trash2 size={14} />
                              </button>
                            ) : (
                              <button onClick={() => openDeletionModal(sale)} className="flex items-center gap-1 rounded-xl border-2 border-amber-400 px-3 py-2.5 text-sm font-bold text-amber-700 active:scale-95">
                                <Trash2 size={14} />
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* --- DETAILS & NOTE MODAL --- */}
      {isDetailsModalOpen && selectedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-fade-in" onClick={() => setDetailsModalOpen(false)} />
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl animate-scale-in">
            <button onClick={() => setDetailsModalOpen(false)} className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100"><X size={20} /></button>
            <h3 className="text-xl font-bold text-slate-800">Transaction Details</h3>
            <p className="mb-4 text-sm text-slate-500">Customer: <span className="font-semibold">{selectedSale.customerName}</span></p>

            <div className="mb-6">
              <label className="mb-2 block text-xs font-bold uppercase text-slate-500">Note</label>
              <textarea className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:bg-white focus:ring-4 focus:ring-brand-100" rows="3" placeholder="Add a note here…" value={noteText} onChange={(e) => setNoteText(e.target.value)} />
              <button onClick={handleSaveNote} className="mt-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-700">Save Note</button>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700">
                <Calendar size={16} className="text-emerald-600" /> Payment History
              </h4>
              <div className="max-h-40 overflow-y-auto rounded-xl bg-slate-50 p-3">
                {selectedSale.paidAmount > 0 && (!selectedSale.repaymentHistory || selectedSale.repaymentHistory.length === 0) && (
                  <div className="flex justify-between border-b border-slate-100 py-1 text-sm last:border-0">
                    <span className="text-slate-500">{selectedSale.date} (Initial)</span>
                    <span className="font-bold text-emerald-700">+ Rs. {selectedSale.paidAmount.toLocaleString()}</span>
                  </div>
                )}
                {selectedSale.repaymentHistory && selectedSale.repaymentHistory.map((rec, idx) => (
                  <div key={idx} className="flex justify-between border-b border-slate-200 py-2 text-sm last:border-0">
                    <span className="font-medium text-slate-500">{rec.date}</span>
                    <span className="font-bold text-emerald-700">+ Rs. {rec.amount.toLocaleString()}</span>
                  </div>
                ))}
                {selectedSale.paidAmount === 0 && (!selectedSale.repaymentHistory || selectedSale.repaymentHistory.length === 0) && (
                  <p className="text-center text-xs italic text-slate-400">No payments made yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- STAFF DELETION REQUEST MODAL --- */}
      {isDeletionModalOpen && selectedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-fade-in" onClick={() => setDeletionModalOpen(false)} />
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-bold text-amber-800">
                <AlertTriangle size={20} className="text-amber-600" /> Request Deletion
              </h3>
              <button onClick={() => setDeletionModalOpen(false)} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"><X size={20} /></button>
            </div>

            <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5">
              <Info size={14} className="flex-shrink-0 text-amber-700" />
              <p className="text-xs font-medium text-amber-900">Your request needs admin approval before any changes are made.</p>
            </div>

            <div className="mb-4 rounded-xl bg-slate-50 p-4">
              <p className="mb-1 text-sm"><span className="font-semibold">Customer:</span> {selectedSale.customerName}</p>
              <p className="mb-1 text-sm"><span className="font-semibold">Date:</span> {selectedSale.date}</p>
              <p className="mb-2 text-sm"><span className="font-semibold">Amount:</span> Rs. {selectedSale.totalAmount.toLocaleString()}</p>
              <div className="border-t border-slate-200 pt-2">
                <p className="mb-1 text-xs font-bold text-slate-600">Items to be returned:</p>
                {selectedSale.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-xs text-slate-600">
                    <span className="capitalize">{item.colorName}</span>
                    <span className="font-semibold text-emerald-600">+{item.quantity || item.qty} units</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <label className="mb-2 block text-sm font-bold text-slate-700">Reason for Deletion <span className="text-rose-500">*</span></label>
              <textarea
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                className="w-full resize-none rounded-xl border-2 border-slate-200 p-3 text-sm outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100"
                placeholder="Explain why this transaction should be deleted (min 15 characters)…"
                rows="3"
                maxLength="300"
              />
              <p className="mt-1 text-xs text-slate-500">{deletionReason.length}/300 characters</p>
            </div>

            <button onClick={handleSubmitDeletionRequest} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 py-3 font-bold text-white shadow-lg transition-all hover:bg-amber-700 active:scale-95">
              <Trash2 size={18} /> Request Deletion
            </button>
          </div>
        </div>
      )}

      {/* --- REPAYMENT MODAL --- */}
      {isRepayModalOpen && selectedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-fade-in" onClick={() => setRepayModalOpen(false)} />
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Add Payment</h3>
              <button onClick={() => setRepayModalOpen(false)} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div className="mb-4 rounded-2xl bg-brand-50 p-4">
              <div className="mb-1 flex justify-between text-sm"><span className="text-slate-500">Total:</span><span className="font-bold">Rs. {selectedSale.totalAmount.toLocaleString()}</span></div>
              <div className="flex justify-between border-t border-brand-100 pt-2 text-lg font-bold text-rose-500"><span>Balance Due:</span><span>Rs. {(selectedSale.totalAmount - selectedSale.paidAmount).toLocaleString()}</span></div>
            </div>
            <input type="number" value={repayAmount} onChange={e => setRepayAmount(e.target.value)} className="mb-4 w-full rounded-xl border-2 border-slate-200 p-3 text-lg font-bold outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100" placeholder="Amount (Rs)" autoFocus inputMode="decimal" />
            <button onClick={handleRepaySubmit} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 font-bold text-white transition-all hover:bg-emerald-700 active:scale-95"><CheckCircle size={18} /> Confirm Payment</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransactionHistory;
