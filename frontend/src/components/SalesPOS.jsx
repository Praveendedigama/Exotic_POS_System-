import { useState } from 'react';
import axios from 'axios';
import { Save, Plus, Minus, X } from 'lucide-react';

const SalesPOS = ({ products, fetchData, API_URL }) => {
  const [customer, setCustomer] = useState('');
  const [note, setNote] = useState('');
  const [cart, setCart] = useState([]); 
  
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [paidAmount, setPaidAmount] = useState('');
  
  // Bottom Sheet State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const getColor = (name) => {
    const n = name?.toLowerCase() || '';
    if (n.includes('blue') || n.includes('white')) return '#3b82f6';
    if (n.includes('red')) return '#ef4444';
    if (n.includes('yellow')) return '#eab308';
    if (n.includes('green')) return '#22c55e';
    if (n.includes('black')) return '#1f2937';
    if (n.includes('purple')) return '#9333ea';
    return '#94a3b8';
  };

  const addToCart = () => {
    if (!selectedProduct) return alert("Please select a product!");
    if (qty <= 0) return alert("Quantity must be at least 1");
    
    const existingItem = cart.find(item => item.productId === selectedProduct._id);
    const currentCartQty = existingItem ? existingItem.qty : 0;
    
    if ((currentCartQty + qty) > selectedProduct.stockCount) {
      return alert(`Only ${selectedProduct.stockCount} items available.`);
    }

    if (existingItem) {
      setCart(cart.map(item => item.productId === selectedProduct._id ? { ...item, qty: item.qty + qty } : item));
    } else {
      setCart([...cart, { 
        productId: selectedProduct._id, 
        colorName: selectedProduct.colorName,
        price: selectedProduct.unitPrice, 
        qty: qty 
      }]);
    }
    
    setQty(1);
    setSelectedProduct(null);
    
    // ✅ Automatically open bottom sheet after adding item
    setIsCheckoutOpen(true);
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
    const product = products.find(p => p._id === item.productId);
    
    if (newQty > product.stockCount) {
      alert(`Only ${product.stockCount} items available.`);
      return;
    }
    
    setCart(cart.map((item, i) => i === index ? { ...item, qty: newQty } : item));
  };

  const handleCheckout = async () => {
    if (!customer) return alert("Customer Name Required");
    if (cart.length === 0) return alert("Cart is empty!");

    const total = cart.reduce((s, i) => s + (i.price * i.qty), 0);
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
      items: cart.map(item => ({
        productId: item.productId,
        colorName: item.colorName,
        price: item.price,
        quantity: item.qty
      }))
    };

    try {
      await axios.post(`${API_URL}/transactions`, payload);
      alert("Sale Completed! ✅");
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
      alert("Sale Failed! Check connection.");
    }
  };

  const total = cart.reduce((s, i) => s + (i.price * i.qty), 0);
  const balance = total - (parseFloat(paidAmount) || 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="relative h-full">
      {/* MOBILE-FIRST LAYOUT */}
      <div className="lg:grid lg:grid-cols-3 lg:gap-6 h-full">
        
        {/* --- MAIN CONTENT (PRODUCTS) --- */}
        <div className="lg:col-span-2 space-y-4 md:space-y-6">
          
          {/* Product Selection - Priority #1 on Mobile */}
          <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-gray-100">
            <h2 className="text-lg md:text-xl font-bold mb-4 text-gray-800">Select Products</h2>
            
            {products.length === 0 ? (
              <p className="text-gray-400 text-sm italic text-center py-8">No products in inventory.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-4 gap-3 md:gap-4">
                {products.map(p => (
                  <button 
                    key={p._id}
                    onClick={() => { setSelectedProduct(p); setQty(1); }}
                    disabled={p.stockCount <= 0}
                    className={`relative group flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all active:scale-95 min-h-[100px] md:min-h-[120px]
                      ${selectedProduct?._id === p._id 
                        ? 'border-blue-500 bg-blue-50 shadow-lg' 
                        : 'border-gray-200 bg-white hover:border-blue-300 hover:shadow-md'
                      }
                      ${p.stockCount <= 0 ? 'opacity-40 cursor-not-allowed' : ''}
                    `}
                  >
                    {/* Color Circle */}
                    <div 
                      className="w-12 h-12 md:w-14 md:h-14 rounded-full shadow-md flex items-center justify-center border-2 border-white ring-2 ring-gray-200" 
                      style={{ backgroundColor: getColor(p.colorName) }}
                    >
                      <span className="text-[10px] md:text-xs text-white font-bold drop-shadow-md">
                        {(p.unitPrice/1000).toFixed(1)}k
                      </span>
                    </div>
                    
                    {/* Product Name */}
                    <span className="text-xs md:text-sm font-bold text-gray-700 capitalize text-center leading-tight">
                      {p.colorName}
                    </span>
                    
                    {/* Stock Badge */}
                    <span className={`absolute -top-1 -right-1 text-[10px] text-white px-2 py-0.5 rounded-full font-bold shadow-sm
                      ${p.stockCount > 0 ? 'bg-gray-800' : 'bg-red-500'}
                    `}>
                      {p.stockCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quantity Selector - Shows when product selected */}
          {selectedProduct && (
            <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-4 rounded-xl border-2 border-blue-200 shadow-lg animate-fade-in">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-12 h-12 rounded-full border-2 border-white shadow-md" 
                    style={{ backgroundColor: getColor(selectedProduct.colorName) }}
                  ></div>
                  <div>
                    <h3 className="font-bold text-gray-800 text-base md:text-lg capitalize">
                      {selectedProduct.colorName}
                    </h3>
                    <p className="text-xs text-blue-600 font-bold">
                      Available: {selectedProduct.stockCount} | Rs. {selectedProduct.unitPrice.toLocaleString()}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  {/* Quantity Controls - Large touch targets */}
                  <div className="flex items-center bg-white rounded-xl shadow-md border-2 border-blue-300">
                    <button 
                      onClick={() => setQty(Math.max(1, qty - 1))} 
                      className="px-4 py-3 hover:bg-gray-100 text-gray-600 font-bold transition-all active:scale-95 min-w-[44px] min-h-[44px]"
                    >
                      <Minus size={20}/>
                    </button>
                    <input 
                      type="number" 
                      value={qty} 
                      onChange={(e) => setQty(Math.max(1, Math.min(selectedProduct.stockCount, parseInt(e.target.value) || 1)))}
                      className="w-16 text-center font-bold text-lg text-gray-800 outline-none" 
                    />
                    <button 
                      onClick={() => setQty(Math.min(selectedProduct.stockCount, qty + 1))} 
                      className="px-4 py-3 hover:bg-gray-100 text-gray-600 font-bold transition-all active:scale-95 min-w-[44px] min-h-[44px]"
                    >
                      <Plus size={20}/>
                    </button>
                  </div>
                  
                  {/* Add to Bill Button */}
                  <button 
                    onClick={addToCart} 
                    className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 flex-1 sm:flex-none min-h-[44px]"
                  >
                    Add to Bill
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Cart Items - Desktop Only (Mobile uses FAB) */}
          <div className="hidden lg:block bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h4 className="text-sm font-bold text-gray-500 uppercase mb-3 tracking-wider">Cart Items</h4>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="bg-gray-50 rounded-lg p-6 text-center text-gray-400 text-sm border border-dashed border-gray-200">
                  No items added yet.
                </div>
              ) : (
                cart.map((item, index) => (
                  <div key={index} className="flex justify-between items-center bg-gray-50 p-3 rounded-lg border border-gray-100 hover:bg-white hover:shadow-sm transition-all">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: getColor(item.colorName) }}></div>
                      <span className="font-bold text-gray-700 capitalize">{item.colorName}</span>
                      
                      {/* Inline Qty Adjust */}
                      <div className="flex items-center gap-1 ml-auto">
                        <button 
                          onClick={() => updateCartQty(index, item.qty - 1)}
                          className="p-1 hover:bg-gray-200 rounded transition-all active:scale-95"
                        >
                          <Minus size={14}/>
                        </button>
                        <span className="text-sm font-bold text-gray-600 min-w-[24px] text-center">
                          {item.qty}
                        </span>
                        <button 
                          onClick={() => updateCartQty(index, item.qty + 1)}
                          className="p-1 hover:bg-gray-200 rounded transition-all active:scale-95"
                        >
                          <Plus size={14}/>
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-gray-800">Rs. {(item.price * item.qty).toLocaleString()}</span>
                      <button 
                        onClick={() => removeFromCart(index)} 
                        className="text-gray-400 hover:text-red-500 transition-colors p-1"
                      >
                        <X size={18}/>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* --- DESKTOP PAYMENT SIDEBAR --- */}
        <div className="hidden lg:block bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:sticky lg:top-4 h-fit">
          <h3 className="text-lg font-bold mb-6 text-gray-800">Payment Summary</h3>
          
          <div className="space-y-6">
            <div className="flex justify-between items-end">
              <span className="text-gray-500 font-bold">Total Amount</span>
              <span className="text-2xl font-black text-gray-800">Rs. {total.toLocaleString()}</span>
            </div>
            
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase">Customer Name</label>
              <input 
                value={customer} 
                onChange={e => setCustomer(e.target.value)} 
                className="w-full border p-3 rounded-lg mt-1 outline-none focus:ring-2 ring-blue-500 bg-gray-50 focus:bg-white" 
                placeholder="Enter Name" 
              />
            </div>
            
            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
              <label className="text-xs text-blue-600 font-bold uppercase mb-1 block">Amount Paid (Rs)</label>
              <input 
                type="number" 
                value={paidAmount} 
                onChange={e => setPaidAmount(e.target.value)} 
                className="w-full bg-white border border-blue-200 p-3 rounded-lg text-right font-bold text-xl outline-none focus:ring-2 ring-blue-400 text-gray-800" 
                placeholder="0" 
              />
            </div>

            <div>
              <label className="text-xs text-gray-400 font-bold uppercase mb-1 block">Note (Optional)</label>
              <textarea 
                value={note} 
                onChange={e => setNote(e.target.value)} 
                className="w-full border border-gray-200 p-3 rounded-lg text-sm outline-none focus:ring-2 ring-gray-200 bg-gray-50 focus:bg-white resize-none" 
                placeholder="Add a short note..." 
                rows="2"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-medium">Balance Due</span>
                <span className={`text-lg font-bold ${balance > 0 ? 'text-red-500' : 'text-green-600'}`}>
                  Rs. {balance > 0 ? balance.toLocaleString() : 0}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 text-sm">Status</span>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide 
                  ${balance <= 0 ? 'bg-green-100 text-green-700' : (parseFloat(paidAmount)>0 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700')}
                `}>
                  {balance <= 0 ? 'Paid' : (parseFloat(paidAmount)>0 ? 'Partial' : 'Credit')}
                </span>
              </div>
            </div>

            <button 
              onClick={handleCheckout} 
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-blue-200 transition-all active:scale-95 flex items-center justify-center gap-2 mt-4 min-h-[56px]"
            >
              <Save size={20}/> Complete Sale
            </button>
          </div>
        </div>
      </div>

      {/* --- MOBILE FLOATING BILL FAB (Always Visible with Bounce Animation) --- */}
      {cart.length > 0 && (
        <button
          onClick={() => setIsCheckoutOpen(true)}
          className="lg:hidden fixed bottom-20 right-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-2xl shadow-2xl px-5 py-3 flex items-center gap-3 transition-all active:scale-95 z-40 animate-bounce-once hover:shadow-blue-500/50"
        >
          <div className="flex flex-col items-start">
            <span className="text-[10px] font-medium uppercase tracking-wide opacity-90">Proceed to</span>
            <span className="text-lg font-bold leading-tight">Bill</span>
          </div>
          <div className="border-l border-white/30 pl-3 flex flex-col items-end">
            <span className="text-xs opacity-90">{cartItemCount} items</span>
            <span className="text-base font-black">Rs. {total.toLocaleString()}</span>
          </div>
          <div className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-7 h-7 flex items-center justify-center text-xs font-bold shadow-lg animate-pulse">
            {cart.length}
          </div>
        </button>
      )}

      {/* --- MOBILE BOTTOM SHEET CHECKOUT (Optimized & Compact) --- */}
      {isCheckoutOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="lg:hidden fixed inset-0 bg-black/60 z-50 animate-fade-in"
            onClick={() => setIsCheckoutOpen(false)}
          ></div>
          
          {/* Bottom Sheet - Optimized Layout */}
          <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl z-50 max-h-[80vh] flex flex-col animate-slide-up pb-16">
            {/* Sticky Header */}
            <div className="sticky top-0 bg-white pt-2 pb-3 border-b border-gray-200 z-10 flex-shrink-0 rounded-t-3xl">
              <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto mb-2"></div>
              <div className="flex justify-between items-center px-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-800">Complete Bill</h3>
                  <p className="text-xs text-gray-500">{cartItemCount} items • Rs. {total.toLocaleString()}</p>
                </div>
                <button 
                  onClick={() => setIsCheckoutOpen(false)}
                  className="p-2 hover:bg-gray-100 rounded-full transition-all active:scale-95 min-w-[44px] min-h-[44px] flex items-center justify-center"
                >
                  <X size={20} className="text-gray-600"/>
                </button>
              </div>
            </div>

            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 custom-scrollbar">
              {/* Cart Summary - Compact & Scrollable */}
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-200">
                <h4 className="text-xs font-bold text-gray-500 uppercase mb-2">Order Items</h4>
                <div className="space-y-1.5 max-h-32 overflow-y-auto custom-scrollbar">
                  {cart.map((item, index) => (
                    <div key={index} className="flex justify-between items-center text-sm py-1">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: getColor(item.colorName) }}></div>
                        <span className="font-medium capitalize truncate">{item.colorName}</span>
                        <span className="text-gray-500 flex-shrink-0">×{item.qty}</span>
                      </div>
                      <span className="font-bold text-gray-800 flex-shrink-0">Rs. {(item.price * item.qty).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-gray-300 mt-2 pt-2 flex justify-between items-center">
                  <span className="font-bold text-gray-700 text-sm">Total Amount</span>
                  <span className="text-xl font-black text-gray-800">Rs. {total.toLocaleString()}</span>
                </div>
              </div>

              {/* Customer Name - Compact */}
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">Customer Name</label>
                <input 
                  value={customer} 
                  onChange={e => setCustomer(e.target.value)} 
                  className="w-full border-2 border-gray-300 p-3 rounded-xl outline-none focus:ring-2 ring-blue-500 focus:border-blue-500 text-sm min-h-[48px]" 
                  placeholder="Enter customer name" 
                />
              </div>

              {/* Payment Amount - Compact */}
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">Amount Paid</label>
                <input 
                  type="number" 
                  value={paidAmount} 
                  onChange={e => setPaidAmount(e.target.value)} 
                  className="w-full border-2 border-blue-400 bg-blue-50 p-3 rounded-xl text-right font-bold text-xl outline-none focus:ring-2 ring-blue-500 text-gray-800 min-h-[48px]" 
                  placeholder="0" 
                  inputMode="decimal"
                />
                <div className="flex justify-between items-center mt-1.5 text-xs">
                  <span className="text-gray-500 font-medium">Balance Due</span>
                  <span className={`font-bold ${balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    Rs. {balance > 0 ? balance.toLocaleString() : 0}
                  </span>
                </div>
              </div>

              {/* Note - Compact */}
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">Note (Optional)</label>
                <textarea 
                  value={note} 
                  onChange={e => setNote(e.target.value)} 
                  className="w-full border-2 border-gray-300 p-2.5 rounded-xl text-sm outline-none focus:ring-2 ring-blue-500 resize-none" 
                  placeholder="Add a note..." 
                  rows="2"
                />
              </div>
            </div>

            {/* Sticky Footer - Complete Sale Button */}
            <div className="sticky bottom-0 bg-white border-t border-gray-200 px-4 pt-3 pb-4 flex-shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
              <button 
                onClick={handleCheckout} 
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-3.5 rounded-xl font-bold text-base shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 min-h-[52px]"
              >
                <Save size={20}/> Complete Sale
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SalesPOS;
