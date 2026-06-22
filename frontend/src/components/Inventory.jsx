import { useState, useRef, useMemo } from 'react';
import axios from 'axios';
import { Trash2, Save, Edit, Package, Check, X, Plus, Minus, History, Search, AlertTriangle, Boxes } from 'lucide-react';
import { useUser } from '@clerk/clerk-react';
import { getColor } from '../utils/colors';
import { useToast, useConfirm } from './ui/Feedback';

const Inventory = ({ products, fetchData, API_URL, role }) => {
  const { user } = useUser();
  const toast = useToast();
  const confirm = useConfirm();
  const username = user?.fullName || user?.username || 'Staff User';

  const [form, setForm] = useState({ id: null, colorName: '', unitWeight: '', unitPrice: '', stockCount: '' });
  const formRef = useRef(null);
  const [search, setSearch] = useState('');

  // Mobile inline editing state
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ unitPrice: '', stockCount: '' });

  // Staff Stock Request State
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [requestForm, setRequestForm] = useState({ requestType: 'add', quantity: '', reason: '' });

  // Staff Request History
  const [myRequests, setMyRequests] = useState([]);
  const [showMyRequests, setShowMyRequests] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.colorName?.toLowerCase().includes(q));
  }, [products, search]);

  const totalUnits = products.reduce((sum, p) => sum + (p.stockCount || 0), 0);
  const lowStockCount = products.filter((p) => p.stockCount > 0 && p.stockCount < 5).length;
  const outOfStockCount = products.filter((p) => p.stockCount <= 0).length;

  // Fetch staff's own requests
  const fetchMyRequests = async () => {
    if (role !== 'staff') return;
    try {
      const res = await axios.get(`${API_URL}/stock-requests/my/${encodeURIComponent(username)}`);
      setMyRequests(res.data);
    } catch (error) {
      console.error('Failed to fetch requests', error);
    }
  };

  const handleSave = async () => {
    if (role === 'staff') return toast.error('Access denied: staff cannot add or edit items');
    if (!form.colorName || !form.unitPrice || !form.stockCount) {
      return toast.warning('Please fill all required fields');
    }

    try {
      if (form.id) {
        await axios.put(`${API_URL}/products/${form.id}`, form);
        toast.success('Product updated');
      } else {
        await axios.post(`${API_URL}/products`, form);
        toast.success('Product added');
      }
      setForm({ id: null, colorName: '', unitWeight: '', unitPrice: '', stockCount: '' });
      fetchData();
    } catch (error) {
      toast.error('Error saving product');
    }
  };

  const handleDelete = async (id) => {
    if (role === 'staff') return toast.error('Access denied');
    const ok = await confirm({
      title: 'Delete this product?',
      message: 'This permanently removes the colour from your inventory.',
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await axios.delete(`${API_URL}/products/${id}`);
      toast.success('Product deleted');
      fetchData();
    } catch (error) {
      toast.error('Delete failed');
    }
  };

  const handleReset = async () => {
    if (role !== 'admin') return toast.error('Admin only');
    const ok = await confirm({
      title: 'Factory reset?',
      message: 'This deletes ALL sales & batch history. Inventory is kept. This cannot be undone.',
      confirmText: 'Reset System',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await axios.post(`${API_URL}/reset`);
      toast.success('System reset complete');
      fetchData();
    } catch (error) {
      toast.error('Reset failed');
    }
  };

  const handleEdit = (p) => {
    if (role === 'staff') return toast.error('Access denied');
    setForm({ id: p._id, colorName: p.colorName, unitWeight: p.unitWeight, unitPrice: p.unitPrice, stockCount: p.stockCount });
    if (formRef.current) formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Mobile inline edit handlers
  const handleMobileEdit = (p) => {
    if (role === 'staff') return toast.error('Access denied');
    setEditingId(p._id);
    setEditForm({ unitPrice: p.unitPrice, stockCount: p.stockCount });
  };

  const handleMobileSave = async (p) => {
    if (!editForm.unitPrice || !editForm.stockCount) {
      return toast.warning('Please fill all required fields');
    }
    try {
      await axios.put(`${API_URL}/products/${p._id}`, {
        colorName: p.colorName,
        unitWeight: p.unitWeight,
        unitPrice: editForm.unitPrice,
        stockCount: editForm.stockCount,
      });
      toast.success('Product updated');
      setEditingId(null);
      fetchData();
    } catch (error) {
      toast.error('Error updating product');
    }
  };

  const handleMobileCancel = () => {
    setEditingId(null);
    setEditForm({ unitPrice: '', stockCount: '' });
  };

  // Staff Request Handlers
  const handleOpenRequestModal = (product) => {
    setSelectedProduct(product);
    setRequestForm({ requestType: 'add', quantity: '', reason: '' });
    setIsRequestModalOpen(true);
  };

  const handleSubmitRequest = async () => {
    if (!requestForm.quantity || parseInt(requestForm.quantity) <= 0) {
      return toast.warning('Please enter a valid quantity');
    }
    if (!requestForm.reason || requestForm.reason.trim().length < 10) {
      return toast.warning('Please provide a detailed reason (min 10 characters)');
    }
    try {
      await axios.post(`${API_URL}/stock-requests`, {
        productId: selectedProduct._id,
        requestedBy: username,
        requestType: requestForm.requestType,
        quantity: parseInt(requestForm.quantity),
        reason: requestForm.reason,
      });
      toast.success('Request sent to admin for approval', { title: 'Submitted ✅' });
      setIsRequestModalOpen(false);
      setRequestForm({ requestType: 'add', quantity: '', reason: '' });
      setSelectedProduct(null);
      fetchMyRequests();
    } catch (error) {
      toast.error('Failed to submit request. Please try again.');
    }
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-slate-800">Inventory</h3>
        <div className="flex gap-2">
          {role === 'staff' && (
            <button
              onClick={() => {
                setShowMyRequests(!showMyRequests);
                if (!showMyRequests) fetchMyRequests();
              }}
              className="flex items-center gap-1 rounded-xl border border-brand-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-600 transition-all hover:bg-brand-50 active:scale-95"
            >
              <History size={14} /> My Requests
            </button>
          )}
          {role === 'admin' && (
            <button
              onClick={handleReset}
              className="flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-500 transition-all hover:bg-rose-50 active:scale-95"
            >
              <Trash2 size={14} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* SUMMARY STATS */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-soft">
          <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Boxes size={16} />
          </div>
          <p className="text-xl font-extrabold text-slate-800">{products.length}</p>
          <p className="text-[11px] font-medium text-slate-400">Colours</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-soft">
          <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Package size={16} />
          </div>
          <p className="text-xl font-extrabold text-slate-800">{totalUnits}</p>
          <p className="text-[11px] font-medium text-slate-400">Total units</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-soft">
          <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <AlertTriangle size={16} />
          </div>
          <p className="text-xl font-extrabold text-slate-800">{lowStockCount + outOfStockCount}</p>
          <p className="text-[11px] font-medium text-slate-400">Low / out</p>
        </div>
      </div>

      {/* STAFF REQUEST HISTORY */}
      {role === 'staff' && showMyRequests && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
          <h4 className="mb-3 text-sm font-bold uppercase text-slate-700">My Request History</h4>
          {myRequests.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">No requests yet</p>
          ) : (
            <div className="space-y-3">
              {myRequests.map((req) => (
                <div
                  key={req._id}
                  className={`rounded-2xl border-2 p-3 ${
                    req.status === 'approved'
                      ? 'border-emerald-200 bg-emerald-50'
                      : req.status === 'rejected'
                      ? 'border-rose-200 bg-rose-50'
                      : 'border-amber-200 bg-amber-50'
                  }`}
                >
                  <div className="mb-2 flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: getColor(req.colorName) }} />
                      <h5 className="text-sm font-bold capitalize text-slate-800">{req.productName}</h5>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                        req.status === 'approved' ? 'bg-emerald-600' : req.status === 'rejected' ? 'bg-rose-600' : 'bg-amber-600'
                      }`}
                    >
                      {req.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="mb-1 text-xs text-slate-600">
                    <span className="font-semibold">{req.requestType === 'add' ? 'Add' : 'Subtract'}:</span> {req.quantity} units
                  </p>
                  <p className="mb-2 text-xs text-slate-600">
                    <span className="font-semibold">Stock change:</span> {req.currentStock} → {req.newStock}
                  </p>
                  <div className="rounded-lg border border-slate-200 bg-white/60 p-2">
                    <p className="mb-0.5 text-[10px] font-semibold text-slate-500">Reason:</p>
                    <p className="text-xs text-slate-700">{req.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ADMIN FORM */}
      {role !== 'staff' && (
        <div ref={formRef} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card md:p-6">
          <h4 className="mb-3 text-sm font-bold text-slate-700">{form.id ? 'Edit Product' : 'Add New Product'}</h4>
          <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-5">
            <div className="col-span-2 md:col-span-1">
              <label className="text-xs font-bold uppercase text-slate-500">Colour</label>
              <input className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100" value={form.colorName} onChange={(e) => setForm({ ...form, colorName: e.target.value })} placeholder="Ex: Blue" />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500">Weight</label>
              <input className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100" type="number" value={form.unitWeight} onChange={(e) => setForm({ ...form, unitWeight: e.target.value })} placeholder="g" />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500">Price</label>
              <input className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100" type="number" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} placeholder="Rs." />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500">Stock</label>
              <input className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100" type="number" value={form.stockCount} onChange={(e) => setForm({ ...form, stockCount: e.target.value })} placeholder="0" />
            </div>
            <div className="col-span-2 flex gap-2 md:col-span-1">
              <button onClick={handleSave} className="flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-600 p-2.5 font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-95">
                <Save size={16} /> {form.id ? 'Update' : 'Add'}
              </button>
              {form.id && (
                <button onClick={() => setForm({ id: null, colorName: '', unitWeight: '', unitPrice: '', stockCount: '' })} className="rounded-xl bg-slate-400 px-4 font-bold text-white transition-all hover:bg-slate-500 active:scale-95">
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SEARCH */}
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search colours…"
          className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-medium text-slate-700 shadow-soft outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        />
      </div>

      {/* DESKTOP TABLE VIEW */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left">
            <thead className="border-b bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="p-4">Colour</th>
                <th className="p-4">Weight</th>
                <th className="p-4">Price</th>
                <th className="p-4">Stock</th>
                {role !== 'staff' && <th className="p-4">Actions</th>}
              </tr>
            </thead>
            <tbody className="text-sm">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-slate-400">No products found.</td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p._id} className="border-b transition-colors last:border-0 hover:bg-slate-50">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-6 w-6 rounded-full ring-2 ring-white shadow-sm" style={{ backgroundColor: getColor(p.colorName) }} />
                        <span className="font-bold capitalize text-slate-700">{p.colorName}</span>
                      </div>
                    </td>
                    <td className="p-4 text-slate-600">{p.unitWeight}g</td>
                    <td className="p-4 font-medium text-slate-700">Rs. {p.unitPrice?.toLocaleString()}</td>
                    <td className="p-4">
                      <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${p.stockCount <= 0 ? 'bg-rose-100 text-rose-600' : p.stockCount < 5 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {p.stockCount}
                      </span>
                    </td>
                    {role !== 'staff' && (
                      <td className="p-4">
                        <div className="flex gap-2">
                          <button onClick={() => handleEdit(p)} className="rounded-lg p-2 text-brand-500 transition-colors hover:bg-brand-50"><Edit size={16} /></button>
                          <button onClick={() => handleDelete(p._id)} className="rounded-lg p-2 text-rose-500 transition-colors hover:bg-rose-50"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MOBILE CARD VIEW */}
      <div className="block space-y-2.5 md:hidden">
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-slate-400 shadow-soft">
            <Package size={44} className="mx-auto mb-2 text-slate-300" />
            <p className="text-sm">No products found</p>
          </div>
        ) : (
          filteredProducts.map((p) => {
            const isEditing = editingId === p._id;
            const isOut = p.stockCount <= 0;
            const isLow = p.stockCount > 0 && p.stockCount < 5;
            return (
              <div key={p._id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft">
                <div className="flex items-center gap-3 p-3">
                  {/* Colour hero */}
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl shadow-md ring-2 ring-white" style={{ backgroundColor: getColor(p.colorName) }}>
                    <span className="text-[10px] font-extrabold text-white drop-shadow">{(p.unitPrice / 1000).toFixed(1)}k</span>
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-sm font-bold capitalize text-slate-800">{p.colorName}</h4>
                    <p className="text-xs text-slate-500">{p.unitWeight}g • Rs. {p.unitPrice?.toLocaleString()}</p>
                  </div>

                  {/* Stock pill */}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${isOut ? 'bg-rose-100 text-rose-700' : isLow ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {isOut ? 'Out' : `${p.stockCount} left`}
                  </span>

                  {/* Actions */}
                  {role === 'staff' ? (
                    <button onClick={() => handleOpenRequestModal(p)} className="flex flex-shrink-0 items-center gap-1 rounded-xl bg-brand-50 px-2.5 py-2 text-[11px] font-bold text-brand-600 transition-colors hover:bg-brand-100 active:scale-95">
                      <Edit size={13} /> Request
                    </button>
                  ) : (
                    !isEditing && (
                      <div className="flex flex-shrink-0 gap-1">
                        <button onClick={() => handleMobileEdit(p)} className="rounded-xl bg-brand-50 p-2 text-brand-600 transition-colors hover:bg-brand-100 active:scale-95"><Edit size={15} /></button>
                        <button onClick={() => handleDelete(p._id)} className="rounded-xl bg-rose-50 p-2 text-rose-600 transition-colors hover:bg-rose-100 active:scale-95"><Trash2 size={15} /></button>
                      </div>
                    )
                  )}
                </div>

                {/* Inline edit */}
                {isEditing && (
                  <div className="space-y-2.5 border-t border-slate-100 bg-slate-50 p-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Price (Rs.)</label>
                        <input type="number" value={editForm.unitPrice} onChange={(e) => setEditForm({ ...editForm, unitPrice: e.target.value })} className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm outline-none focus:ring-4 focus:ring-brand-100" placeholder="Price" />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Stock</label>
                        <input type="number" value={editForm.stockCount} onChange={(e) => setEditForm({ ...editForm, stockCount: e.target.value })} className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm outline-none focus:ring-4 focus:ring-brand-100" placeholder="Stock" />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleMobileSave(p)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-600 active:scale-95">
                        <Check size={14} /> Save
                      </button>
                      <button onClick={handleMobileCancel} className="rounded-xl bg-slate-400 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-500 active:scale-95">
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* STAFF STOCK REQUEST BOTTOM SHEET */}
      {isRequestModalOpen && selectedProduct && (
        <>
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm animate-fade-in" onClick={() => setIsRequestModalOpen(false)} />
          <div className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-4xl bg-white shadow-sheet animate-slide-up">
            {/* Header */}
            <div className="flex-shrink-0 rounded-t-4xl bg-brand-gradient px-4 pb-4 pt-2.5 text-white">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/30" />
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl ring-2 ring-white/40" style={{ backgroundColor: getColor(selectedProduct.colorName) }} />
                  <div>
                    <h3 className="text-lg font-bold">Request Stock Update</h3>
                    <p className="text-sm capitalize text-white/80">{selectedProduct.colorName}</p>
                  </div>
                </div>
                <button onClick={() => setIsRequestModalOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full transition-all hover:bg-white/20 active:scale-90">
                  <X size={22} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Current Stock</p>
                <p className="text-2xl font-extrabold text-slate-800">{selectedProduct.stockCount} units</p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-700">Action Type</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setRequestForm({ ...requestForm, requestType: 'add' })}
                    className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-4 transition-all active:scale-95 ${requestForm.requestType === 'add' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white'}`}
                  >
                    <Plus size={24} className={requestForm.requestType === 'add' ? 'text-emerald-600' : 'text-slate-400'} />
                    <span className={`text-sm font-bold ${requestForm.requestType === 'add' ? 'text-emerald-700' : 'text-slate-600'}`}>Add Stock</span>
                  </button>
                  <button
                    onClick={() => setRequestForm({ ...requestForm, requestType: 'subtract' })}
                    className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-4 transition-all active:scale-95 ${requestForm.requestType === 'subtract' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-white'}`}
                  >
                    <Minus size={24} className={requestForm.requestType === 'subtract' ? 'text-rose-600' : 'text-slate-400'} />
                    <span className={`text-sm font-bold ${requestForm.requestType === 'subtract' ? 'text-rose-700' : 'text-slate-600'}`}>Subtract Stock</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-700">Quantity</label>
                <input
                  type="number"
                  value={requestForm.quantity}
                  onChange={(e) => setRequestForm({ ...requestForm, quantity: e.target.value })}
                  className="min-h-[52px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 text-lg font-bold outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
                  placeholder="Enter quantity"
                  min="1"
                  inputMode="numeric"
                />
                {requestForm.quantity && (
                  <p className="mt-2 text-xs text-slate-500">
                    New stock will be:{' '}
                    <span className="font-bold text-slate-700">
                      {requestForm.requestType === 'add'
                        ? selectedProduct.stockCount + parseInt(requestForm.quantity || 0)
                        : selectedProduct.stockCount - parseInt(requestForm.quantity || 0)}{' '}
                      units
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-700">
                  Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={requestForm.reason}
                  onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })}
                  className="w-full resize-none rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
                  placeholder="Explain why this update is needed (min 10 characters)…"
                  rows="3"
                  maxLength="200"
                />
                <p className="mt-1 text-xs text-slate-500">{requestForm.reason.length}/200 characters</p>
              </div>
            </div>

            {/* Footer */}
            <div className="flex-shrink-0 border-t border-slate-100 bg-white px-4 pt-3 pb-safe">
              <button onClick={handleSubmitRequest} className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-gradient py-3.5 text-base font-bold text-white shadow-float transition-all active:scale-95">
                <Check size={20} /> Submit Request
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Inventory;
