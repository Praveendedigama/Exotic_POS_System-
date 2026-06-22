import { useState, useMemo } from 'react';
import axios from 'axios';
import { Save, Plus, Minus, X, Search, ShoppingBag, Check, Trash2 } from 'lucide-react';
import { getColor } from '../utils/colors';
import { useToast } from './ui/Feedback';

const SalesPOS = ({ products, fetchData, API_URL }) => {
  const toast = useToast();
  const [customer, setCustomer] = useState('');
  const [note, setNote] = useState('');
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [paidAmount, setPaidAmount] = useState('');

  // Bottom Sheet State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.colorName?.toLowerCase().includes(q));
  }, [products, search]);

  const addToCart = () => {
    if (!selectedProduct) return toast.warning('Please select a product first');
    if (qty <= 0) return toast.warning('Quantity must be at least 1');

    const existingItem = cart.find((item) => item.productId === selectedProduct._id);
    const currentCartQty = existingItem ? existingItem.qty : 0;

    if (currentCartQty + qty > selectedProduct.stockCount) {
      return toast.error(`Only ${selectedProduct.stockCount} units of ${selectedProduct.colorName} available`);
    }

    if (existingItem) {
      setCart(cart.map((item) => (item.productId === selectedProduct._id ? { ...item, qty: item.qty + qty } : item)));
    } else {
      setCart([
        ...cart,
        {
          productId: selectedProduct._id,
          colorName: selectedProduct.colorName,
          price: selectedProduct.unitPrice,
          qty: qty,
        },
      ]);
    }

    toast.success(`${qty} × ${selectedProduct.colorName} added to bill`);
    setQty(1);
    setSelectedProduct(null);
  };

  const removeFromCart = (index) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const updateCartQty = (index, newQty) => {
    if (newQty <= 0) {
      removeFromCart(index);
      return;
    }

    const item = cart[index];
    const product = products.find((p) => p._id === item.productId);

    if (newQty > product.stockCount) {
      toast.error(`Only ${product.stockCount} units available`);
      return;
    }

    setCart(cart.map((item, i) => (i === index ? { ...item, qty: newQty } : item)));
  };

  const handleCheckout = async () => {
    if (!customer.trim()) return toast.warning('Customer name is required');
    if (cart.length === 0) return toast.warning('Cart is empty');

    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const paid = parseFloat(paidAmount) || 0;

    let status = 'Paid';
    if (paid === 0) status = 'Credit';
    else if (paid < total) status = 'Partial';

    const payload = {
      customerName: customer,
      date: new Date().toISOString().split('T')[0],
      status,
      totalAmount: total,
      paidAmount: paid,
      note: note,
      items: cart.map((item) => ({
        productId: item.productId,
        colorName: item.colorName,
        price: item.price,
        quantity: item.qty,
      })),
    };

    try {
      await axios.post(`${API_URL}/transactions`, payload);
      toast.success('Sale completed successfully!', { title: 'Done ✅' });
      // Reset All
      setCart([]);
      setCustomer('');
      setPaidAmount('');
      setNote('');
      setSelectedProduct(null);
      setQty(1);
      setIsCheckoutOpen(false);
      fetchData();
    } catch (error) {
      toast.error('Sale failed — check your connection and try again');
    }
  };

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const balance = total - (parseFloat(paidAmount) || 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="relative h-full">
      <div className="h-full lg:grid lg:grid-cols-3 lg:gap-6">
        {/* --- MAIN CONTENT (PRODUCTS) --- */}
        <div className="space-y-4 lg:col-span-2 lg:space-y-6">
          {/* Product Selection */}
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card md:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-800 md:text-xl">Select Product</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500">
                {filteredProducts.length} items
              </span>
            </div>

            {/* Search */}
            <div className="relative mb-4">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search colours…"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-700 outline-none transition-all focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
              />
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-12 text-center">
                <ShoppingBag size={40} className="mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-medium text-slate-400">
                  {products.length === 0 ? 'No products in inventory.' : 'No colours match your search.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 md:gap-4 lg:grid-cols-4">
                {filteredProducts.map((p) => {
                  const isSelected = selectedProduct?._id === p._id;
                  const isOut = p.stockCount <= 0;
                  return (
                    <button
                      key={p._id}
                      onClick={() => {
                        setSelectedProduct(p);
                        setQty(1);
                      }}
                      disabled={isOut}
                      className={`group relative flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3 transition-all active:scale-95
                        ${isSelected
                          ? 'border-brand-500 bg-brand-50 shadow-float'
                          : 'border-slate-100 bg-white hover:border-brand-200 hover:shadow-card'
                        }
                        ${isOut ? 'cursor-not-allowed opacity-40' : ''}
                      `}
                    >
                      {/* Selected check */}
                      {isSelected && (
                        <span className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white shadow">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}

                      {/* Stock badge */}
                      <span
                        className={`absolute right-2 top-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold shadow-sm
                          ${isOut ? 'bg-rose-500 text-white' : p.stockCount < 5 ? 'bg-amber-100 text-amber-700' : 'bg-slate-800 text-white'}
                        `}
                      >
                        {isOut ? 'Out' : p.stockCount}
                      </span>

                      {/* Colour hero */}
                      <span
                        className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-md ring-4 ring-white"
                        style={{ backgroundColor: getColor(p.colorName) }}
                      >
                        <span className="text-xs font-extrabold text-white drop-shadow">
                          {(p.unitPrice / 1000).toFixed(1)}k
                        </span>
                      </span>

                      <span className="text-center text-xs font-bold capitalize leading-tight text-slate-700 md:text-sm">
                        {p.colorName}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quantity Selector - DESKTOP inline */}
          {selectedProduct && (
            <div className="hidden rounded-2xl border-2 border-brand-200 bg-gradient-to-r from-brand-50 to-indigo-50 p-4 shadow-card lg:block">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl shadow-md ring-2 ring-white" style={{ backgroundColor: getColor(selectedProduct.colorName) }} />
                  <div>
                    <h3 className="text-lg font-bold capitalize text-slate-800">{selectedProduct.colorName}</h3>
                    <p className="text-xs font-bold text-brand-600">
                      Available: {selectedProduct.stockCount} • Rs. {selectedProduct.unitPrice.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-2xl border-2 border-brand-200 bg-white shadow-sm">
                    <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-4 py-3 font-bold text-slate-600 transition-all hover:bg-slate-100 active:scale-95">
                      <Minus size={20} />
                    </button>
                    <input
                      type="number"
                      value={qty}
                      onChange={(e) => setQty(Math.max(1, Math.min(selectedProduct.stockCount, parseInt(e.target.value) || 1)))}
                      className="w-16 text-center text-lg font-bold text-slate-800 outline-none"
                    />
                    <button onClick={() => setQty(Math.min(selectedProduct.stockCount, qty + 1))} className="px-4 py-3 font-bold text-slate-600 transition-all hover:bg-slate-100 active:scale-95">
                      <Plus size={20} />
                    </button>
                  </div>
                  <button onClick={addToCart} className="rounded-2xl bg-brand-600 px-6 py-3 font-bold text-white shadow-float transition-all hover:bg-brand-700 active:scale-95">
                    Add to Bill
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Cart Items - Desktop Only */}
          <div className="hidden rounded-2xl border border-slate-100 bg-white p-6 shadow-card lg:block">
            <h4 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">Cart Items</h4>
            <div className="custom-scrollbar max-h-64 space-y-2 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-400">
                  No items added yet.
                </div>
              ) : (
                cart.map((item, index) => (
                  <div key={index} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 transition-all hover:bg-white hover:shadow-sm">
                    <div className="flex flex-1 items-center gap-3">
                      <div className="h-3 w-3 rounded-full" style={{ backgroundColor: getColor(item.colorName) }} />
                      <span className="font-bold capitalize text-slate-700">{item.colorName}</span>
                      <div className="ml-auto flex items-center gap-1">
                        <button onClick={() => updateCartQty(index, item.qty - 1)} className="rounded p-1 transition-all hover:bg-slate-200 active:scale-95">
                          <Minus size={14} />
                        </button>
                        <span className="min-w-[24px] text-center text-sm font-bold text-slate-600">{item.qty}</span>
                        <button onClick={() => updateCartQty(index, item.qty + 1)} className="rounded p-1 transition-all hover:bg-slate-200 active:scale-95">
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-800">Rs. {(item.price * item.qty).toLocaleString()}</span>
                      <button onClick={() => removeFromCart(index)} className="p-1 text-slate-400 transition-colors hover:text-rose-500">
                        <X size={18} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* --- DESKTOP PAYMENT SIDEBAR --- */}
        <div className="hidden h-fit rounded-2xl border border-slate-100 bg-white p-6 shadow-card lg:sticky lg:top-4 lg:block">
          <h3 className="mb-6 text-lg font-bold text-slate-800">Payment Summary</h3>

          <div className="space-y-6">
            <div className="flex items-end justify-between">
              <span className="font-bold text-slate-500">Total Amount</span>
              <span className="text-2xl font-black text-slate-800">Rs. {total.toLocaleString()}</span>
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-slate-500">Customer Name</label>
              <input
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
                placeholder="Enter Name"
              />
            </div>

            <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4">
              <label className="mb-1 block text-xs font-bold uppercase text-brand-600">Amount Paid (Rs)</label>
              <input
                type="number"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-xl border border-brand-200 bg-white p-3 text-right text-xl font-bold text-slate-800 outline-none focus:ring-4 focus:ring-brand-100"
                placeholder="0"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-400">Note (Optional)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:bg-white focus:ring-4 focus:ring-brand-100"
                placeholder="Add a short note…"
                rows="2"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-500">Balance Due</span>
                <span className={`text-lg font-bold ${balance > 0 ? 'text-rose-500' : 'text-emerald-600'}`}>
                  Rs. {balance > 0 ? balance.toLocaleString() : 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">Status</span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide
                  ${balance <= 0 ? 'bg-emerald-100 text-emerald-700' : parseFloat(paidAmount) > 0 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}`}>
                  {balance <= 0 ? 'Paid' : parseFloat(paidAmount) > 0 ? 'Partial' : 'Credit'}
                </span>
              </div>
            </div>

            <button onClick={handleCheckout} className="mt-4 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 py-4 text-lg font-bold text-white shadow-float transition-all hover:bg-brand-700 active:scale-95">
              <Save size={20} /> Complete Sale
            </button>
          </div>
        </div>
      </div>

      {/* ===================== MOBILE FLOATING LAYER ===================== */}

      {/* Selected-product action bar (mobile) — thumb reachable */}
      {selectedProduct && (
        <div
          className="fixed inset-x-3 z-40 animate-slide-up lg:hidden"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 5rem)' }}
        >
          <div className="rounded-3xl border border-slate-100 bg-white p-3 shadow-sheet">
            <div className="mb-3 flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl shadow-md ring-2 ring-white" style={{ backgroundColor: getColor(selectedProduct.colorName) }} />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-bold capitalize text-slate-800">{selectedProduct.colorName}</h3>
                <p className="text-xs font-bold text-brand-600">
                  {selectedProduct.stockCount} left • Rs. {selectedProduct.unitPrice.toLocaleString()}
                </p>
              </div>
              <button onClick={() => setSelectedProduct(null)} className="rounded-full p-2 text-slate-400 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-2xl border-2 border-slate-200 bg-slate-50">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-4 py-2.5 font-bold text-slate-600 active:scale-90">
                  <Minus size={18} />
                </button>
                <input
                  type="number"
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Math.min(selectedProduct.stockCount, parseInt(e.target.value) || 1)))}
                  className="w-12 bg-transparent text-center text-lg font-bold text-slate-800 outline-none"
                  inputMode="numeric"
                />
                <button onClick={() => setQty(Math.min(selectedProduct.stockCount, qty + 1))} className="px-4 py-2.5 font-bold text-slate-600 active:scale-90">
                  <Plus size={18} />
                </button>
              </div>
              <button onClick={addToCart} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-gradient py-3 font-bold text-white shadow-float active:scale-95">
                <Plus size={18} /> Add to Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating cart bar (mobile) */}
      {cart.length > 0 && !selectedProduct && (
        <button
          onClick={() => setIsCheckoutOpen(true)}
          className="fixed inset-x-3 z-40 flex items-center justify-between rounded-3xl bg-brand-gradient px-5 py-3.5 text-white shadow-float transition-all active:scale-[0.98] lg:hidden"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 5rem)' }}
        >
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20">
              <ShoppingBag size={20} />
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-extrabold text-brand-700 shadow ring-2 ring-brand-600">
                {cart.length}
              </span>
            </div>
            <div className="text-left">
              <p className="text-[11px] font-medium uppercase tracking-wide opacity-90">{cartItemCount} items in bill</p>
              <p className="text-lg font-extrabold leading-tight">Rs. {total.toLocaleString()}</p>
            </div>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-white/20 px-4 py-2 text-sm font-bold">
            Checkout →
          </span>
        </button>
      )}

      {/* ===================== MOBILE CHECKOUT SHEET ===================== */}
      {isCheckoutOpen && (
        <>
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm animate-fade-in lg:hidden" onClick={() => setIsCheckoutOpen(false)} />

          <div className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-4xl bg-white shadow-sheet animate-slide-up lg:hidden">
            {/* Header */}
            <div className="flex-shrink-0 rounded-t-4xl border-b border-slate-100 bg-white px-4 pb-3 pt-2.5">
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300" />
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Complete Bill</h3>
                  <p className="text-xs text-slate-500">{cartItemCount} items • Rs. {total.toLocaleString()}</p>
                </div>
                <button onClick={() => setIsCheckoutOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 active:scale-90">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {/* Order items with inline edit */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                <h4 className="mb-2 text-xs font-bold uppercase text-slate-500">Order Items</h4>
                <div className="custom-scrollbar max-h-44 space-y-1.5 overflow-y-auto">
                  {cart.map((item, index) => (
                    <div key={index} className="flex items-center gap-2 rounded-xl bg-white p-2">
                      <div className="h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: getColor(item.colorName) }} />
                      <span className="flex-1 truncate text-sm font-semibold capitalize text-slate-700">{item.colorName}</span>
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => updateCartQty(index, item.qty - 1)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 active:scale-90">
                          <Minus size={14} />
                        </button>
                        <span className="min-w-[20px] text-center text-sm font-bold text-slate-700">{item.qty}</span>
                        <button onClick={() => updateCartQty(index, item.qty + 1)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 active:scale-90">
                          <Plus size={14} />
                        </button>
                      </div>
                      <span className="w-20 text-right text-sm font-bold text-slate-800">Rs. {(item.price * item.qty).toLocaleString()}</span>
                      <button onClick={() => removeFromCart(index)} className="rounded-lg p-1 text-slate-300 hover:text-rose-500">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
                  <span className="text-sm font-bold text-slate-700">Total</span>
                  <span className="text-xl font-black text-slate-800">Rs. {total.toLocaleString()}</span>
                </div>
              </div>

              {/* Customer */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Customer Name</label>
                <input
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                  className="min-h-[50px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
                  placeholder="Enter customer name"
                />
              </div>

              {/* Payment with quick chips */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Amount Paid</label>
                <div className="mb-2 flex gap-2">
                  <button onClick={() => setPaidAmount(String(total))} className="flex-1 rounded-xl border border-emerald-200 bg-emerald-50 py-2 text-xs font-bold text-emerald-700 active:scale-95">
                    Full
                  </button>
                  <button onClick={() => setPaidAmount(String(Math.round(total / 2)))} className="flex-1 rounded-xl border border-amber-200 bg-amber-50 py-2 text-xs font-bold text-amber-700 active:scale-95">
                    Half
                  </button>
                  <button onClick={() => setPaidAmount('0')} className="flex-1 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 active:scale-95">
                    Credit
                  </button>
                </div>
                <input
                  type="number"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="min-h-[50px] w-full rounded-2xl border-2 border-brand-300 bg-brand-50 p-3 text-right text-xl font-bold text-slate-800 outline-none focus:ring-4 focus:ring-brand-100"
                  placeholder="0"
                  inputMode="decimal"
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Balance Due</span>
                  <span className={`text-sm font-bold ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    Rs. {balance > 0 ? balance.toLocaleString() : 0}
                  </span>
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Note (Optional)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full resize-none rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
                  placeholder="Add a note…"
                  rows="2"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex-shrink-0 border-t border-slate-100 bg-white px-4 pt-3 pb-safe shadow-[0_-4px_20px_-8px_rgba(16,24,40,0.15)]">
              <button onClick={handleCheckout} className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-gradient py-3.5 text-base font-bold text-white shadow-float transition-all active:scale-95">
                <Save size={20} /> Complete Sale • Rs. {total.toLocaleString()}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SalesPOS;
