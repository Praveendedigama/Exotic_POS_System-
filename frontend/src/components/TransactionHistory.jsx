import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Filter, Trash2, FileText, Info, Wallet, X, CheckCircle, Edit3, Calendar, ChevronDown, ChevronUp, AlertTriangle, Package, Clock } from 'lucide-react';
import { useUser } from "@clerk/clerk-react";

const TransactionHistory = ({ sales, fetchData, API_URL, role }) => {
  const { user } = useUser();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [showBin, setShowBin] = useState(false); 

  // --- MODALS STATE ---
  const [isRepayModalOpen, setRepayModalOpen] = useState(false);
  const [isDetailsModalOpen, setDetailsModalOpen] = useState(false); // Note & History Modal
  const [isDeletionModalOpen, setDeletionModalOpen] = useState(false); // Deletion Request Modal (Staff)
  const [isAdminDeleteModalOpen, setAdminDeleteModalOpen] = useState(false); // Direct Delete Modal (Admin)
  const [isAdminReviewOpen, setAdminReviewOpen] = useState(false); // Admin Review Modal
  
  const [selectedSale, setSelectedSale] = useState(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [noteText, setNoteText] = useState('');
  const [deletionReason, setDeletionReason] = useState('');
  
  // --- DELETION REQUESTS STATE ---
  const [pendingDeletions, setPendingDeletions] = useState([]);
  const [myDeletionRequests, setMyDeletionRequests] = useState([]); // Staff's own requests
  
  // --- MOBILE CARD EXPANSION STATE ---
  const [expandedId, setExpandedId] = useState(null);

  // Fetch pending deletion requests (Admin only)
  const fetchPendingDeletions = async () => {
    if (role !== 'admin') return;
    try {
      const res = await axios.get(`${API_URL}/deletion-requests/pending`);
      setPendingDeletions(res.data);
    } catch (error) {
      console.error("Failed to fetch deletion requests", error);
    }
  };

  // Fetch staff's own deletion requests
  const fetchMyDeletionRequests = async () => {
    if (role !== 'staff') return;
    try {
      const username = user?.fullName || user?.username || 'Staff User';
      const res = await axios.get(`${API_URL}/deletion-requests/my/${username}`);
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
  const filteredSales = sales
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
      return dateMatch && statusMatch;
    })
    .sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      const dateDiff = dateB - dateA;
      
      if (dateDiff === 0) {
        if (a.createdAt && b.createdAt) {
          return new Date(b.createdAt) - new Date(a.createdAt);
        }
        return b._id > a._id ? 1 : -1;
      }
      
      return dateDiff;
    });

  // Open deletion request modal (Staff) or direct delete modal (Admin)
  const openDeletionModal = (sale) => {
    setSelectedSale(sale);
    setDeletionReason('');
    
    if (role === 'admin') {
      setAdminDeleteModalOpen(true);
    } else {
      setDeletionModalOpen(true);
    }
  };

  // Admin: Direct delete with stock reversal
  const handleAdminDirectDelete = async () => {
    if (!selectedSale) return;

    // Double confirmation for admin
    const totalUnits = selectedSale.items.reduce((sum, i) => sum + (i.quantity || i.qty || 0), 0);
    const confirmMessage = `⚠️ CONFIRM DELETION\n\nThis action will IMMEDIATELY:\n• Return ${totalUnits} units to stock\n• Adjust batch financial totals\n• Mark transaction as deleted\n\nCustomer: ${selectedSale.customerName}\nAmount: Rs. ${selectedSale.totalAmount.toLocaleString()}\n\nThis cannot be undone. Continue?`;
    
    if (!confirm(confirmMessage)) {
      return;
    }

    // Second confirmation
    if (!confirm("Are you absolutely sure? This will affect inventory and financial records.")) {
      return;
    }

    try {
      const username = user?.fullName || user?.username || 'Admin';
      
      // First create a deletion request
      const requestRes = await axios.post(`${API_URL}/deletion-requests`, {
        transactionId: selectedSale._id,
        requestedBy: username,
        reason: 'Admin direct deletion - immediate action'
      });

      // Immediately approve it to trigger stock reversal
      const approveRes = await axios.put(`${API_URL}/deletion-requests/${requestRes.data.request._id}/approve`, {
        reviewedBy: username
      });

      alert(`✅ Transaction Deleted Successfully!\n\nStock Updates:\n${approveRes.data.stockUpdates.map(u => `• ${u.colorName}: +${u.quantityReturned} units (now ${u.newStock})`).join('\n')}\n\nBatch totals have been adjusted.`);
      
      setAdminDeleteModalOpen(false);
      setSelectedSale(null);
      fetchData();
      fetchPendingDeletions();
    } catch (error) {
      alert("Failed to delete transaction. Please try again.");
      console.error(error);
    }
  };

  // Submit deletion request (Staff only)
  const handleSubmitDeletionRequest = async () => {
    if (!deletionReason || deletionReason.trim().length < 15) {
      return alert("Please provide a detailed reason (minimum 15 characters)");
    }

    try {
      const username = user?.fullName || user?.username || 'Staff User';
      
      await axios.post(`${API_URL}/deletion-requests`, {
        transactionId: selectedSale._id,
        requestedBy: username,
        reason: deletionReason
      });

      alert("Deletion request submitted successfully! ✅\n\nAdmin will review your request. Stock will only be reversed if approved.");
      
      setDeletionModalOpen(false);
      setDeletionReason('');
      setSelectedSale(null);
      fetchMyDeletionRequests();
    } catch (error) {
      alert("Failed to submit deletion request");
      console.error(error);
    }
  };

  // Check if transaction has pending deletion request
  const hasPendingDeletionRequest = (transactionId) => {
    return myDeletionRequests.some(req => 
      req.transactionId === transactionId && req.status === 'pending'
    );
  };

  // Admin: Approve deletion request
  const handleApproveDeletion = async (request) => {
    if (!confirm(`Approve deletion? This will:\n• Return ${request.items.reduce((sum, i) => sum + (i.quantity || i.qty), 0)} units to stock\n• Adjust batch totals\n• Mark transaction as deleted`)) {
      return;
    }

    try {
      const res = await axios.put(`${API_URL}/deletion-requests/${request._id}/approve`, {
        reviewedBy: user?.fullName || user?.username || 'Admin'
      });

      alert(`✅ Deletion Approved!\n\nStock Updates:\n${res.data.stockUpdates.map(u => `• ${u.colorName}: +${u.quantityReturned} units (now ${u.newStock})`).join('\n')}`);
      
      fetchPendingDeletions();
      fetchData();
      setAdminReviewOpen(false);
    } catch (error) {
      alert("Failed to approve deletion");
      console.error(error);
    }
  };

  // Admin: Reject deletion request
  const handleRejectDeletion = async (request) => {
    if (!confirm("Reject this deletion request?")) return;

    try {
      await axios.put(`${API_URL}/deletion-requests/${request._id}/reject`, {
        reviewedBy: user?.fullName || user?.username || 'Admin'
      });

      alert("Deletion request rejected");
      fetchPendingDeletions();
      setAdminReviewOpen(false);
    } catch (error) {
      alert("Failed to reject deletion");
      console.error(error);
    }
  };

  // Open Payment Modal
  const openRepayModal = (sale) => {
    setSelectedSale(sale);
    setRepayAmount('');
    setRepayModalOpen(true);
  };

  // ✅ Open Details/Edit Note Modal
  const openDetailsModal = (sale) => {
    setSelectedSale(sale);
    setNoteText(sale.note || ""); // තිබ්බ Note එක ගන්න, නැත්නම් හිස් කරන්න
    setDetailsModalOpen(true);
  };

  // ✅ Submit Payment
  const handleRepaySubmit = async () => {
    if (!repayAmount || parseFloat(repayAmount) <= 0) return alert("Enter valid amount");
    const balance = selectedSale.totalAmount - selectedSale.paidAmount;
    if (parseFloat(repayAmount) > balance) return alert(`Cannot pay more than due amount (Rs. ${balance})`);
    try {
        await axios.put(`${API_URL}/transactions/${selectedSale._id}/repay`, { amount: parseFloat(repayAmount) });
        alert("Payment Updated! ✅");
        setRepayModalOpen(false);
        fetchData(); 
    } catch (error) { alert("Update Failed"); }
  };

  // ✅ Save Edited Note
  const handleSaveNote = async () => {
    try {
        await axios.put(`${API_URL}/transactions/${selectedSale._id}/note`, { note: noteText });
        alert("Note Updated! 📝");
        setDetailsModalOpen(false);
        fetchData();
    } catch (error) { alert("Failed to update note"); }
  };

  return (
    <div className="space-y-4">
      {/* ADMIN REVIEW PANEL - Pending Deletion Requests */}
      {role === 'admin' && pendingDeletions.length > 0 && !showBin && (
        <div className="bg-gradient-to-r from-orange-50 to-red-50 border-2 border-orange-300 rounded-xl p-4 shadow-lg">
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle size={20} className="text-orange-600"/>
              <h3 className="text-lg font-bold text-orange-800">Pending Deletion Requests</h3>
              <span className="bg-orange-600 text-white text-xs font-bold px-2 py-1 rounded-full">
                {pendingDeletions.length}
              </span>
            </div>
            <button 
              onClick={() => setAdminReviewOpen(!isAdminReviewOpen)}
              className="text-sm text-orange-600 hover:text-orange-800 font-semibold"
            >
              {isAdminReviewOpen ? 'Hide' : 'Review'}
            </button>
          </div>

          {isAdminReviewOpen && (
            <div className="space-y-3 mt-4">
              {pendingDeletions.map((req) => {
                const totalUnits = req.items.reduce((sum, i) => sum + (i.quantity || i.qty || 0), 0);
                return (
                  <div key={req._id} className="bg-white rounded-lg p-4 border-2 border-orange-200 shadow-sm">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-bold text-gray-800">{req.customerName}</h4>
                        <p className="text-xs text-gray-500">Date: {req.transactionDate}</p>
                        <p className="text-xs text-gray-500">Requested by: {req.requestedBy}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-gray-700">Rs. {req.totalAmount.toLocaleString()}</p>
                        <p className="text-xs text-gray-500">Paid: Rs. {req.paidAmount.toLocaleString()}</p>
                      </div>
                    </div>

                    {/* Stock Reversal Preview */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Package size={14} className="text-blue-600"/>
                        <p className="text-xs font-bold text-blue-800 uppercase">Stock Reversal Preview</p>
                      </div>
                      <div className="space-y-1">
                        {req.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-xs">
                            <span className="text-gray-700 capitalize">{item.colorName}</span>
                            <span className="font-semibold text-green-600">+{item.quantity || item.qty} units</span>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-blue-700 font-bold mt-2 pt-2 border-t border-blue-200">
                        Total: {totalUnits} units will be returned to stock
                      </p>
                    </div>

                    {/* Reason */}
                    <div className="bg-gray-50 rounded-lg p-3 mb-3">
                      <p className="text-xs font-bold text-gray-500 uppercase mb-1">Reason:</p>
                      <p className="text-sm text-gray-700">{req.reason}</p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApproveDeletion(req)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2"
                      >
                        <CheckCircle size={16}/> Approve & Reverse Stock
                      </button>
                      <button
                        onClick={() => handleRejectDeletion(req)}
                        className="bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded-lg font-semibold text-sm"
                      >
                        <X size={16}/>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MAIN TRANSACTION HISTORY */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden relative">
       
       {/* --- 1. DETAILS & NOTE EDIT MODAL --- */}
       {isDetailsModalOpen && selectedSale && (
         <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md animation-fade-in relative">
                <button onClick={() => setDetailsModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={20}/></button>
                
                <h3 className="text-xl font-bold text-gray-800 mb-1">Transaction Details</h3>
                <p className="text-sm text-gray-500 mb-4">Customer: <span className="font-semibold">{selectedSale.customerName}</span></p>
                
                {/* Editable Note Section */}
                <div className="mb-6">
                    <label className="text-xs font-bold text-gray-500 uppercase mb-2 block">Note (Edit)</label>
                    <textarea 
                        className="w-full border border-gray-200 bg-gray-50 p-3 rounded-xl text-sm focus:ring-2 ring-blue-500 outline-none"
                        rows="3"
                        placeholder="Add a note here..."
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                    />
                    <button onClick={handleSaveNote} className="mt-2 text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-blue-700 transition-colors">
                        Save Note
                    </button>
                </div>

                {/* Repayment History Section */}
                <div className="border-t pt-4">
                    <h4 className="text-sm font-bold text-gray-700 flex items-center gap-2 mb-3">
                        <Calendar size={16} className="text-green-600"/> Payment History
                    </h4>
                    
                    <div className="bg-gray-50 rounded-xl p-3 max-h-40 overflow-y-auto">
                        {/* Initial Payment Display */}
                        {selectedSale.paidAmount > 0 && (!selectedSale.repaymentHistory || selectedSale.repaymentHistory.length === 0) && (
                             <div className="flex justify-between text-sm py-1 border-b border-gray-100 last:border-0">
                                <span className="text-gray-500">{selectedSale.date} (Initial)</span>
                                <span className="font-bold text-green-700">+ Rs. {selectedSale.paidAmount}</span>
                             </div>
                        )}

                        {/* Repayment List */}
                        {selectedSale.repaymentHistory && selectedSale.repaymentHistory.map((rec, idx) => (
                            <div key={idx} className="flex justify-between text-sm py-2 border-b border-gray-200 last:border-0">
                                <span className="text-gray-500 font-medium">{rec.date}</span>
                                <span className="font-bold text-green-700">+ Rs. {rec.amount.toLocaleString()}</span>
                            </div>
                        ))}

                        {/* No history fallback */}
                        {selectedSale.paidAmount === 0 && (!selectedSale.repaymentHistory || selectedSale.repaymentHistory.length === 0) && (
                            <p className="text-xs text-gray-400 text-center italic">No payments made yet.</p>
                        )}
                    </div>
                </div>
            </div>
         </div>
       )}

       {/* --- 2. ADMIN DIRECT DELETE MODAL --- */}
       {isAdminDeleteModalOpen && selectedSale && (
         <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md animation-fade-in border-4 border-red-500">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-red-700 flex items-center gap-2">
                      <AlertTriangle size={24} className="text-red-600"/>
                      Delete Transaction
                    </h3>
                    <button onClick={() => setAdminDeleteModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
                </div>

                {/* Warning Banner */}
                <div className="bg-red-50 border-2 border-red-300 rounded-lg p-3 mb-4">
                  <p className="text-sm font-bold text-red-800 mb-2">⚠️ IMMEDIATE ACTION - NO UNDO</p>
                  <p className="text-xs text-red-700">
                    This will instantly delete the transaction, return stock, and adjust batch totals. This action cannot be reversed.
                  </p>
                </div>

                {/* Transaction Info */}
                <div className="bg-gray-50 rounded-xl p-4 mb-4 border border-gray-200">
                    <p className="text-sm mb-1"><span className="font-semibold">Customer:</span> {selectedSale.customerName}</p>
                    <p className="text-sm mb-1"><span className="font-semibold">Date:</span> {selectedSale.date}</p>
                    <p className="text-sm mb-2"><span className="font-semibold">Amount:</span> Rs. {selectedSale.totalAmount.toLocaleString()}</p>
                    
                    <div className="border-t border-gray-300 pt-2 mt-2">
                      <p className="text-xs font-bold text-gray-600 mb-1">Stock to be returned:</p>
                      {selectedSale.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-xs text-gray-600">
                          <span className="capitalize">{item.colorName}</span>
                          <span className="font-semibold text-green-600">+{item.quantity || item.qty} units</span>
                        </div>
                      ))}
                      <div className="border-t border-gray-300 pt-1 mt-1">
                        <p className="text-xs font-bold text-gray-700">
                          Total: {selectedSale.items.reduce((sum, i) => sum + (i.quantity || i.qty || 0), 0)} units will be returned
                        </p>
                      </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <button
                      onClick={() => setAdminDeleteModalOpen(false)}
                      className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-3 rounded-xl font-bold text-base transition-all"
                  >
                      Cancel
                  </button>
                  <button
                      onClick={handleAdminDirectDelete}
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl font-bold text-base shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                      <Trash2 size={18}/> Delete Now
                  </button>
                </div>
            </div>
         </div>
       )}

       {/* --- 3. STAFF DELETION REQUEST MODAL --- */}
       {isDeletionModalOpen && selectedSale && (
         <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md animation-fade-in">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-amber-800 flex items-center gap-2">
                      <AlertTriangle size={20} className="text-amber-600"/>
                      Request Deletion
                    </h3>
                    <button onClick={() => setDeletionModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
                </div>

                {/* Role Badge */}
                <div className="bg-amber-100 border border-amber-300 rounded-lg p-2 mb-4 flex items-center gap-2">
                  <Info size={14} className="text-amber-700 flex-shrink-0"/>
                  <p className="text-xs text-amber-900 font-medium">
                    As staff, your request requires admin approval before any changes are made.
                  </p>
                </div>

                {/* Transaction Info */}
                <div className="bg-gray-50 rounded-xl p-4 mb-4">
                    <p className="text-sm mb-1"><span className="font-semibold">Customer:</span> {selectedSale.customerName}</p>
                    <p className="text-sm mb-1"><span className="font-semibold">Date:</span> {selectedSale.date}</p>
                    <p className="text-sm mb-2"><span className="font-semibold">Amount:</span> Rs. {selectedSale.totalAmount.toLocaleString()}</p>
                    
                    <div className="border-t border-gray-200 pt-2 mt-2">
                      <p className="text-xs font-bold text-gray-600 mb-1">Items to be returned:</p>
                      {selectedSale.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-xs text-gray-600">
                          <span className="capitalize">{item.colorName}</span>
                          <span className="font-semibold text-green-600">+{item.quantity || item.qty} units</span>
                        </div>
                      ))}
                    </div>
                </div>

                {/* Warning Message */}
                <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 mb-4">
                  <p className="text-xs text-amber-900">
                    <span className="font-bold">Important:</span> Your request will be sent to the Admin for approval. Stock will only be reversed if approved. This will return {selectedSale.items.reduce((sum, i) => sum + (i.quantity || i.qty || 0), 0)} units back to stock and adjust batch totals.
                  </p>
                </div>

                {/* Reason Input */}
                <div className="mb-4">
                    <label className="text-sm font-bold text-gray-700 mb-2 block">
                      Reason for Deletion <span className="text-red-500">*</span>
                    </label>
                    <textarea
                        value={deletionReason}
                        onChange={(e) => setDeletionReason(e.target.value)}
                        className="w-full border-2 border-gray-300 p-3 rounded-xl text-sm outline-none focus:ring-2 ring-orange-500 focus:border-orange-500 resize-none"
                        placeholder="Explain why this transaction should be deleted (minimum 15 characters)..."
                        rows="3"
                        maxLength="300"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {deletionReason.length}/300 characters
                    </p>
                </div>

                {/* Submit Button */}
                <button
                    onClick={handleSubmitDeletionRequest}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white py-3 rounded-xl font-bold text-base shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                    <Trash2 size={18}/> Request Deletion
                </button>
            </div>
         </div>
       )}

       {/* --- 3. REPAYMENT MODAL --- */}
       {isRepayModalOpen && selectedSale && (
         <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animation-fade-in">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-gray-800">Add Payment</h3>
                    <button onClick={() => setRepayModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
                </div>
                <div className="bg-blue-50 p-4 rounded-xl mb-4">
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-500">Total:</span><span className="font-bold">Rs. {selectedSale.totalAmount}</span></div>
                    <div className="flex justify-between text-lg font-bold text-red-500 border-t border-blue-100 pt-2 mt-2"><span>Balance Due:</span><span>Rs. {selectedSale.totalAmount - selectedSale.paidAmount}</span></div>
                </div>
                <input type="number" value={repayAmount} onChange={e => setRepayAmount(e.target.value)} className="w-full border p-3 rounded-lg text-lg font-bold outline-none focus:ring-2 ring-blue-500 mb-4" placeholder="Amount (Rs)" autoFocus />
                <button onClick={handleRepaySubmit} className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2"><CheckCircle size={18}/> Confirm Payment</button>
            </div>
         </div>
       )}

       {/* --- HEADER & FILTERS --- */}
       <div className="p-4 md:p-6 border-b border-gray-100 flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
          <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold text-gray-800">{showBin ? 'Recycle Bin 🗑️' : 'Transaction History'}</h3>
                <button onClick={() => setShowBin(!showBin)} className={`text-xs px-3 py-1 rounded-full border flex items-center gap-1 font-bold transition-colors ${showBin ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-500 border-gray-300 hover:bg-gray-100'}`}>
                    {showBin ? <><FileText size={12}/> View Active</> : <><Trash2 size={12}/> Recycle Bin</>}
                </button>
                {/* Staff: Show pending deletion requests count */}
                {role === 'staff' && myDeletionRequests.filter(r => r.status === 'pending').length > 0 && (
                  <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1">
                    <Clock size={12}/> {myDeletionRequests.filter(r => r.status === 'pending').length} Pending
                  </span>
                )}
              </div>
              {/* {role !== 'admin' && !showBin && (
                  <div className="flex items-center gap-1 text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded w-fit"><Info size={12}/><span>Limited View: Last 7 days</span></div>
              )} */}
          </div>
          
          {!showBin && (
              <div className="flex flex-wrap gap-2 items-center bg-gray-50 p-2 rounded-lg w-full md:w-auto">
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="text-sm border p-1 rounded w-28" />
                <span className="text-gray-400">-</span>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="text-sm border p-1 rounded w-28" />
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="text-sm border p-1 rounded"><option value="All">All</option><option value="Paid">Paid</option><option value="Credit">Credit</option><option value="Partial">Partial</option></select>
                <button onClick={() => {setStartDate(''); setEndDate(''); setFilterStatus('All')}} className="text-xs text-blue-600 hover:underline">Clear</button>
              </div>
          )}
       </div>

       {/* --- TABLE (DESKTOP ONLY) --- */}
       <div className="overflow-x-auto hidden md:block">
        <table className="w-full text-left whitespace-nowrap">
          <thead className="bg-gray-50 border-b text-sm uppercase text-gray-500">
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
                <tr><td colSpan="8" className="p-8 text-center text-gray-400">No records found.</td></tr>
            ) : (
              filteredSales.map((sale) => {
                  const balance = sale.totalAmount - (sale.paidAmount || 0);
                  return (
                  <tr key={sale._id} className={`border-b hover:bg-gray-50 ${sale.isDeleted ? 'bg-red-50' : ''}`}>
                      <td className="p-4 text-gray-600">{sale.date}</td>
                      <td className="p-4 font-medium">{sale.customerName}</td>
                      <td className="p-4 text-gray-600 max-w-xs truncate" title={sale.items.map(i => `${i.colorName} x${i.quantity || i.qty}`).join(', ')}>{sale.items.map(i => `${i.colorName} x${i.quantity || i.qty}`).join(', ')}</td>
                      <td className="p-4 font-bold">Rs. {sale.totalAmount.toLocaleString()}</td>
                      <td className="p-4 text-green-600">Rs. {(sale.paidAmount || 0).toLocaleString()}</td>
                      <td className="p-4 text-red-500 font-semibold">{balance > 0 ? `Rs. ${balance.toLocaleString()}` : '-'}</td>
                      <td className="p-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${sale.status === 'Paid' ? 'bg-green-100 text-green-700' : sale.status === 'Credit' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>{sale.status}</span>
                      </td>
                      
                      {!showBin && (
                          <td className="p-4 flex gap-2 justify-center items-center">
                              {/* ✅ EDIT / DETAILS BUTTON (This opens Note & History) */}
                              <button 
                                onClick={() => openDetailsModal(sale)} 
                                className={`p-2 rounded-lg transition-colors border flex items-center gap-1
                                    ${sale.note ? 'text-yellow-600 bg-yellow-50 border-yellow-200 hover:bg-yellow-100' : 'text-gray-400 border-gray-200 hover:bg-gray-50'}`}
                                title="View Details / Edit Note"
                              >
                                  <Edit3 size={16}/>
                              </button>

                              {/* PAY BUTTON */}
                              {balance > 0 && (
                                <button onClick={() => openRepayModal(sale)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors border border-blue-100 flex items-center gap-1" title="Add Payment">
                                    <Wallet size={16}/> <span className="text-xs font-bold">Pay</span>
                                </button>
                              )}

                              {/* DELETE/REQUEST DELETE BUTTON - Different for Admin vs Staff */}
                              {(role === 'admin' || role === 'staff') && (
                                hasPendingDeletionRequest(sale._id) ? (
                                  <button 
                                    disabled
                                    className="p-2 text-amber-500 bg-amber-50 rounded-lg border border-amber-200 cursor-not-allowed flex items-center gap-1"
                                    title="Deletion request pending"
                                  >
                                    <Clock size={16}/><span className="text-xs font-bold">Pending</span>
                                  </button>
                                ) : role === 'admin' ? (
                                  <button 
                                    onClick={() => openDeletionModal(sale)} 
                                    className="p-2 text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-sm"
                                    title="Delete Transaction (Immediate)"
                                  >
                                    <Trash2 size={16}/>
                                  </button>
                                ) : (
                                  <button 
                                    onClick={() => openDeletionModal(sale)} 
                                    className="p-2 text-amber-700 hover:bg-amber-50 rounded-lg border-2 border-amber-400 transition-colors"
                                    title="Request Deletion (Requires Approval)"
                                  >
                                    <Trash2 size={16}/>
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
      <div className="block md:hidden p-4 space-y-3">
        {filteredSales.length === 0 ? (
          <div className="text-center text-gray-400 py-8">No records found.</div>
        ) : (
          filteredSales.map((sale) => {
            const balance = sale.totalAmount - (sale.paidAmount || 0);
            const isExpanded = expandedId === sale._id;
            
            return (
              <div 
                key={sale._id} 
                className={`bg-white shadow-sm rounded-lg border p-4 transition-all ${sale.isDeleted ? 'bg-red-50 border-red-200' : 'border-gray-200'}`}
              >
                {/* CARD SUMMARY (Always Visible) */}
                <div 
                  onClick={() => setExpandedId(isExpanded ? null : sale._id)}
                  className="cursor-pointer"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-bold text-gray-800 text-base">{sale.customerName}</h4>
                      <p className="text-xs text-gray-500">{sale.date}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${sale.status === 'Paid' ? 'bg-green-100 text-green-700' : sale.status === 'Credit' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {sale.status}
                      </span>
                      {isExpanded ? <ChevronUp size={18} className="text-gray-400"/> : <ChevronDown size={18} className="text-gray-400"/>}
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Total Amount</span>
                    <span className="text-lg font-bold text-gray-800">Rs. {sale.totalAmount.toLocaleString()}</span>
                  </div>
                </div>

                {/* EXPANDED DETAILS */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-gray-200 space-y-3 animate-fade-in">
                    {/* Items List */}
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Items</label>
                      <div className="bg-gray-50 rounded-lg p-2 text-sm text-gray-700">
                        {sale.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between py-1">
                            <span className="capitalize">{item.colorName}</span>
                            <span className="font-semibold">x{item.quantity || item.qty}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Payment Info */}
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase block">Paid</label>
                        <span className="text-green-600 font-semibold">Rs. {(sale.paidAmount || 0).toLocaleString()}</span>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase block">Balance</label>
                        <span className="text-red-500 font-semibold">{balance > 0 ? `Rs. ${balance.toLocaleString()}` : '-'}</span>
                      </div>
                    </div>

                    {/* Note Display */}
                    {sale.note && (
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Note</label>
                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2 text-sm text-gray-700">
                          {sale.note}
                        </div>
                      </div>
                    )}

                    {/* Action Buttons */}
                    {!showBin && (
                      <div className="flex gap-2 pt-2">
                        <button 
                          onClick={() => openDetailsModal(sale)} 
                          className={`flex-1 py-2 px-3 rounded-lg text-sm font-semibold transition-colors border flex items-center justify-center gap-1
                            ${sale.note ? 'text-yellow-600 bg-yellow-50 border-yellow-200' : 'text-gray-600 bg-gray-50 border-gray-200'}`}
                        >
                          <Edit3 size={14}/> Details
                        </button>

                        {balance > 0 && (
                          <button 
                            onClick={() => openRepayModal(sale)} 
                            className="flex-1 py-2 px-3 rounded-lg text-sm font-semibold text-blue-600 bg-blue-50 border border-blue-200 flex items-center justify-center gap-1"
                          >
                            <Wallet size={14}/> Pay
                          </button>
                        )}

                        {(role === 'admin' || role === 'staff') && (
                          hasPendingDeletionRequest(sale._id) ? (
                            <button 
                              disabled
                              className="py-2 px-3 rounded-lg text-sm font-semibold text-amber-600 bg-amber-50 border border-amber-200 cursor-not-allowed flex items-center gap-1"
                              title="Deletion request pending approval"
                            >
                              <Clock size={14}/> Pending
                            </button>
                          ) : role === 'admin' ? (
                            <button 
                              onClick={() => openDeletionModal(sale)} 
                              className="py-2 px-3 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 border border-red-600 transition-colors flex items-center gap-1 shadow-sm"
                              title="Delete Transaction (Immediate)"
                            >
                              <Trash2 size={14}/> Delete
                            </button>
                          ) : (
                            <button 
                              onClick={() => openDeletionModal(sale)} 
                              className="py-2 px-3 rounded-lg text-sm font-semibold text-amber-700 bg-white hover:bg-amber-50 border-2 border-amber-400 transition-colors flex items-center gap-1"
                              title="Request Deletion (Requires Approval)"
                            >
                              <Trash2 size={14}/> Request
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
    </div>
  );
};

export default TransactionHistory;