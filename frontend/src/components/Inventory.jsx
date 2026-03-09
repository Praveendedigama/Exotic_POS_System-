import { useState, useRef } from 'react';
import axios from 'axios';
import { Trash2, Save, Edit, Package, Check, X, Plus, Minus, History } from 'lucide-react';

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

const Inventory = ({ products, fetchData, API_URL, role }) => {
  const [form, setForm] = useState({ id: null, colorName: '', unitWeight: '', unitPrice: '', stockCount: '' });
  const formRef = useRef(null);
  
  // Mobile inline editing state
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ unitPrice: '', stockCount: '' });

  // Staff Stock Request State
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [requestForm, setRequestForm] = useState({
    requestType: 'add',
    quantity: '',
    reason: ''
  });
  
  // Staff Request History
  const [myRequests, setMyRequests] = useState([]);
  const [showMyRequests, setShowMyRequests] = useState(false);

  // Fetch staff's own requests
  const fetchMyRequests = async () => {
    if (role !== 'staff') return;
    try {
      const res = await axios.get(`${API_URL}/stock-requests/my/Staff User`); // Should use actual username
      setMyRequests(res.data);
    } catch (error) {
      console.error("Failed to fetch requests", error);
    }
  };

  // ✅ [FIX] Inventory Tab එකට ආපු ගමන් Data Refresh වෙන්න
  // useEffect(() => {
  //   fetchData();
  // }, []);

  const handleSave = async () => {
    if (role === 'staff') return alert("Access Denied: Staff cannot add/edit items.");
    
    if(!form.colorName || !form.unitPrice || !form.stockCount) {
        return alert("Please fill all required fields!");
    }

    try {
      if (form.id) { 
        await axios.put(`${API_URL}/products/${form.id}`, form);
        alert("Updated! ✅");
      } else { 
        await axios.post(`${API_URL}/products`, form);
        alert("Added! ✅");
      }
      setForm({ id: null, colorName: '', unitWeight: '', unitPrice: '', stockCount: '' });
      fetchData();
    } catch (error) {
      alert("Error saving product");
    }
  };

  const handleDelete = async (id) => {
    if (role === 'staff') return alert("Access Denied");
    if(confirm("Delete this product?")) {
      try {
        await axios.delete(`${API_URL}/products/${id}`);
        fetchData();
      } catch (error) {
        alert("Delete Failed");
      }
    }
  };

  const handleReset = async () => {
    if (role !== 'admin') return alert("Admin Only!");
    if(confirm("⚠️ FACTORY RESET: Delete ALL Data?")) {
      try { await axios.post(`${API_URL}/reset`); alert("System Reset! 🗑️"); fetchData(); } 
      catch (error) { alert("Reset Failed"); }
    }
  };

  const handleEdit = (p) => {
    if (role === 'staff') return alert("Access Denied");
    setForm({ id: p._id, colorName: p.colorName, unitWeight: p.unitWeight, unitPrice: p.unitPrice, stockCount: p.stockCount });
    
    // Smooth scroll to form on mobile
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Mobile inline edit handlers
  const handleMobileEdit = (p) => {
    if (role === 'staff') return alert("Access Denied");
    setEditingId(p._id);
    setEditForm({ unitPrice: p.unitPrice, stockCount: p.stockCount });
  };

  const handleMobileSave = async (p) => {
    if (!editForm.unitPrice || !editForm.stockCount) {
      return alert("Please fill all required fields!");
    }

    try {
      await axios.put(`${API_URL}/products/${p._id}`, {
        colorName: p.colorName,
        unitWeight: p.unitWeight,
        unitPrice: editForm.unitPrice,
        stockCount: editForm.stockCount
      });
      alert("Updated! ✅");
      setEditingId(null);
      fetchData();
    } catch (error) {
      alert("Error updating product");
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
      return alert("Please enter a valid quantity");
    }
    if (!requestForm.reason || requestForm.reason.trim().length < 10) {
      return alert("Please provide a detailed reason (minimum 10 characters)");
    }

    try {
      await axios.post(`${API_URL}/stock-requests`, {
        productId: selectedProduct._id,
        requestedBy: 'Staff User', // This should come from Clerk user data
        requestType: requestForm.requestType,
        quantity: parseInt(requestForm.quantity),
        reason: requestForm.reason
      });

      alert("Stock update request submitted successfully! ✅\nAdmin will review your request.");
      setIsRequestModalOpen(false);
      setRequestForm({ requestType: 'add', quantity: '', reason: '' });
      setSelectedProduct(null);
      fetchMyRequests(); // Refresh request history
    } catch (error) {
      alert("Failed to submit request. Please try again.");
      console.error(error);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER ACTIONS */}
      <div className="flex justify-between items-center">
         <h3 className="text-xl font-bold text-gray-800">Inventory Management</h3>
         <div className="flex gap-2">
           {role === 'staff' && (
             <button 
               onClick={() => {
                 setShowMyRequests(!showMyRequests);
                 if (!showMyRequests) fetchMyRequests();
               }}
               className="text-blue-600 text-xs border border-blue-200 px-3 py-1 rounded hover:bg-blue-50 flex gap-1 items-center"
             >
               <History size={12}/> My Requests
             </button>
           )}
           {role === 'admin' && (
              <button onClick={handleReset} className="text-red-500 text-xs border border-red-200 px-3 py-1 rounded hover:bg-red-50 flex gap-1 items-center">
                  <Trash2 size={12}/> Reset System
              </button>
           )}
         </div>
      </div>

      {/* STAFF REQUEST HISTORY */}
      {role === 'staff' && showMyRequests && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
          <h4 className="text-sm font-bold text-slate-700 uppercase mb-3">My Request History</h4>
          {myRequests.length === 0 ? (
            <p className="text-center text-slate-400 py-6 text-sm">No requests yet</p>
          ) : (
            <div className="space-y-3">
              {myRequests.map((req) => (
                <div 
                  key={req._id}
                  className={`rounded-xl p-3 border-2 ${
                    req.status === 'approved' ? 'bg-emerald-50 border-emerald-200' :
                    req.status === 'rejected' ? 'bg-rose-50 border-rose-200' :
                    'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-4 h-4 rounded-full border-2 border-white shadow-sm" 
                        style={{ backgroundColor: getColor(req.colorName) }}
                      ></div>
                      <h5 className="font-bold text-slate-800 capitalize text-sm">{req.productName}</h5>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      req.status === 'approved' ? 'bg-emerald-600 text-white' :
                      req.status === 'rejected' ? 'bg-rose-600 text-white' :
                      'bg-amber-600 text-white'
                    }`}>
                      {req.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mb-1">
                    <span className="font-semibold">{req.requestType === 'add' ? 'Add' : 'Subtract'}:</span> {req.quantity} units
                  </p>
                  <p className="text-xs text-slate-600 mb-2">
                    <span className="font-semibold">Stock change:</span> {req.currentStock} → {req.newStock}
                  </p>
                  <div className="bg-white/50 rounded-lg p-2 border border-slate-200">
                    <p className="text-[10px] text-slate-500 font-semibold mb-0.5">Reason:</p>
                    <p className="text-xs text-slate-700">{req.reason}</p>
                  </div>
                  {req.reviewedAt && (
                    <p className="text-[10px] text-slate-500 mt-2">
                      Reviewed by {req.reviewedBy} on {new Date(req.reviewedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FORM AREA */}
      {role !== 'staff' ? (
        <div ref={formRef} className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase">Color</label>
              <input className="w-full border p-2 rounded mt-1" value={form.colorName} onChange={e=>setForm({...form, colorName:e.target.value})} placeholder="Ex: Blue" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase">Weight</label>
              <input className="w-full border p-2 rounded mt-1" type="number" value={form.unitWeight} onChange={e=>setForm({...form, unitWeight:e.target.value})} />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase">Price</label>
              <input className="w-full border p-2 rounded mt-1" type="number" value={form.unitPrice} onChange={e=>setForm({...form, unitPrice:e.target.value})} />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase">Stock</label>
              <input className="w-full border p-2 rounded mt-1" type="number" value={form.stockCount} onChange={e=>setForm({...form, stockCount:e.target.value})} />
            </div>
            <div className="flex gap-2">
              <button onClick={handleSave} className="bg-green-600 text-white p-2 rounded w-full flex justify-center items-center gap-1 font-bold shadow-sm hover:bg-green-700">
                <Save size={16}/> {form.id ? 'Update' : 'Add'}
              </button>
              {form.id && <button onClick={()=>setForm({id:null, colorName:'', unitWeight:'', unitPrice:'', stockCount:''})} className="bg-gray-500 text-white p-2 rounded font-bold">Cancel</button>}
            </div>
          </div>
        </div>
      ) : (
        <div >
            {/* <Lock size={20} /> */}
            {/* <span className="font-medium text-sm">Inventory is Read-Only for Staff.</span> */}
        </div>
      )}

      {/* DESKTOP TABLE VIEW */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100 hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[600px]">
            <thead className="bg-gray-50 border-b text-xs uppercase text-gray-500 font-bold">
              <tr>
                <th className="p-3 md:p-4">Color</th>
                <th className="p-3 md:p-4">Weight</th>
                <th className="p-3 md:p-4">Price</th>
                <th className="p-3 md:p-4">Stock</th>
                {role !== 'staff' && <th className="p-3 md:p-4">Actions</th>}
              </tr>
            </thead>
            <tbody className="text-sm">
              {products.length === 0 ? (
                  <tr><td colSpan="5" className="p-6 text-center text-gray-400">Loading or Empty...</td></tr>
              ) : (
                  products.map(p => (
                  <tr key={p._id} className="border-b hover:bg-gray-50 transition-colors">
                      <td className="p-3 md:p-4">
                        <div className="flex items-center gap-2 md:gap-3">
                          <div className="w-5 h-5 md:w-6 md:h-6 rounded-full border shadow-sm flex-shrink-0" style={{backgroundColor: getColor(p.colorName)}}></div>
                          <span className="font-bold text-gray-700 capitalize text-xs md:text-sm">{p.colorName}</span>
                        </div>
                      </td>
                      <td className="p-3 md:p-4 text-xs md:text-sm">{p.unitWeight}g</td>
                      <td className="p-3 md:p-4 font-medium text-xs md:text-sm">Rs. {p.unitPrice}</td>
                      <td className="p-3 md:p-4">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${p.stockCount < 5 ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'}`}>
                              {p.stockCount}
                          </span>
                      </td>
                      {role !== 'staff' && (
                          <td className="p-3 md:p-4">
                            <div className="flex gap-1 md:gap-2">
                              <button onClick={()=>handleEdit(p)} className="text-blue-500 hover:bg-blue-50 p-1.5 md:p-2 rounded"><Edit size={14} className="md:w-4 md:h-4"/></button>
                              <button onClick={()=>handleDelete(p._id)} className="text-red-500 hover:bg-red-50 p-1.5 md:p-2 rounded"><Trash2 size={14} className="md:w-4 md:h-4"/></button>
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

      {/* MOBILE CARD VIEW - Ultra Compact */}
      <div className="block md:hidden">
        {products.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 text-center text-gray-400">
            <Package size={48} className="mx-auto mb-2 text-gray-300"/>
            <p>No products in inventory</p>
          </div>
        ) : (
          <div className="space-y-2">
            {products.map(p => {
              const isEditing = editingId === p._id;
              
              return (
                <div 
                  key={p._id} 
                  className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden"
                >
                  {/* Ultra-Compact Single Row */}
                  <div className="flex items-center gap-2 p-2">
                    {/* Left: Color Circle + Name + Weight */}
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div 
                        className="w-7 h-7 rounded-full border-2 border-gray-200 shadow-sm flex-shrink-0" 
                        style={{backgroundColor: getColor(p.colorName)}}
                      ></div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-gray-800 capitalize text-xs leading-tight truncate">{p.colorName}</h4>
                        <p className="text-[10px] text-gray-500">{p.unitWeight}g</p>
                      </div>
                    </div>
                    
                    {/* Center: Stock Badge + Quantity */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {p.stockCount === 0 ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700">
                          Out
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700">
                          In Stock
                        </span>
                      )}
                      <span className={`text-xs font-bold ${p.stockCount < 5 ? 'text-red-600' : 'text-gray-700'}`}>
                        {p.stockCount}
                      </span>
                    </div>

                    {/* Right: Action Buttons - Staff sees Request, Admin sees Edit/Delete */}
                    {role === 'staff' ? (
                      <button 
                        onClick={() => handleOpenRequestModal(p)} 
                        className="bg-blue-50 hover:bg-blue-100 text-blue-600 px-2 py-1.5 rounded text-[10px] font-bold transition-colors flex items-center gap-1"
                        title="Request Update"
                      >
                        <Edit size={12}/> Request
                      </button>
                    ) : !isEditing && (
                      <div className="flex gap-1 flex-shrink-0">
                        <button 
                          onClick={() => handleMobileEdit(p)} 
                          className="bg-blue-50 hover:bg-blue-100 text-blue-600 p-1.5 rounded transition-colors"
                          title="Edit"
                        >
                          <Edit size={14}/>
                        </button>
                        <button 
                          onClick={() => handleDelete(p._id)} 
                          className="bg-red-50 hover:bg-red-100 text-red-600 p-1.5 rounded transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={14}/>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Expanded Edit Area (shown when editing) */}
                  {isEditing && (
                    <div className="border-t border-gray-200 bg-gray-50 p-3 space-y-2">
                      {/* Price Input */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Price (Rs.)</label>
                        <input 
                          type="number" 
                          value={editForm.unitPrice}
                          onChange={(e) => setEditForm({...editForm, unitPrice: e.target.value})}
                          className="w-full text-sm border border-blue-300 rounded px-2 py-1.5 focus:ring-2 ring-blue-500 outline-none"
                          placeholder="Enter price"
                        />
                      </div>
                      
                      {/* Stock Input */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Stock Count</label>
                        <input 
                          type="number" 
                          value={editForm.stockCount}
                          onChange={(e) => setEditForm({...editForm, stockCount: e.target.value})}
                          className="w-full text-sm border border-blue-300 rounded px-2 py-1.5 focus:ring-2 ring-blue-500 outline-none"
                          placeholder="Enter stock count"
                        />
                      </div>

                      {/* Save & Cancel Buttons */}
                      <div className="flex gap-2 pt-1">
                        <button 
                          onClick={() => handleMobileSave(p)} 
                          className="flex-1 bg-green-500 hover:bg-green-600 text-white py-1.5 px-3 rounded font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Check size={14}/> Save
                        </button>
                        <button 
                          onClick={handleMobileCancel} 
                          className="bg-gray-400 hover:bg-gray-500 text-white py-1.5 px-3 rounded font-semibold text-xs flex items-center justify-center transition-colors"
                        >
                          <X size={14}/>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* STAFF STOCK REQUEST BOTTOM SHEET */}
      {isRequestModalOpen && selectedProduct && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/60 z-50 animate-fade-in"
            onClick={() => setIsRequestModalOpen(false)}
          ></div>
          
          {/* Bottom Sheet */}
          <div className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl shadow-2xl max-h-[85vh] flex flex-col animate-slide-up pb-16">
            {/* Header */}
            <div className="flex-shrink-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white pt-3 pb-4 px-4 rounded-t-3xl">
              <div className="w-12 h-1 bg-white/30 rounded-full mx-auto mb-3"></div>
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-lg font-bold">Request Stock Update</h3>
                  <p className="text-sm text-blue-100 mt-1 capitalize">{selectedProduct.colorName}</p>
                </div>
                <button 
                  onClick={() => setIsRequestModalOpen(false)}
                  className="p-2 hover:bg-white/20 rounded-full transition-all active:scale-95 min-w-[44px] min-h-[44px] flex items-center justify-center"
                >
                  <X size={24}/>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
              {/* Current Stock Info */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Current Stock</p>
                <p className="text-2xl font-bold text-slate-800">{selectedProduct.stockCount} units</p>
              </div>

              {/* Action Type */}
              <div>
                <label className="text-sm font-bold text-slate-700 mb-2 block">Action Type</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setRequestForm({...requestForm, requestType: 'add'})}
                    className={`p-4 rounded-xl border-2 transition-all active:scale-95 flex flex-col items-center gap-2 ${
                      requestForm.requestType === 'add' 
                        ? 'border-emerald-500 bg-emerald-50' 
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <Plus size={24} className={requestForm.requestType === 'add' ? 'text-emerald-600' : 'text-slate-400'}/>
                    <span className={`text-sm font-bold ${requestForm.requestType === 'add' ? 'text-emerald-700' : 'text-slate-600'}`}>
                      Add Stock
                    </span>
                  </button>
                  <button
                    onClick={() => setRequestForm({...requestForm, requestType: 'subtract'})}
                    className={`p-4 rounded-xl border-2 transition-all active:scale-95 flex flex-col items-center gap-2 ${
                      requestForm.requestType === 'subtract' 
                        ? 'border-rose-500 bg-rose-50' 
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <Minus size={24} className={requestForm.requestType === 'subtract' ? 'text-rose-600' : 'text-slate-400'}/>
                    <span className={`text-sm font-bold ${requestForm.requestType === 'subtract' ? 'text-rose-700' : 'text-slate-600'}`}>
                      Subtract Stock
                    </span>
                  </button>
                </div>
              </div>

              {/* Quantity */}
              <div>
                <label className="text-sm font-bold text-slate-700 mb-2 block">Quantity</label>
                <input
                  type="number"
                  value={requestForm.quantity}
                  onChange={(e) => setRequestForm({...requestForm, quantity: e.target.value})}
                  className="w-full border-2 border-slate-300 p-3 rounded-xl text-lg font-bold outline-none focus:ring-2 ring-blue-500 focus:border-blue-500 min-h-[52px]"
                  placeholder="Enter quantity"
                  min="1"
                />
                {requestForm.quantity && (
                  <p className="text-xs text-slate-500 mt-2">
                    New stock will be: <span className="font-bold">
                      {requestForm.requestType === 'add' 
                        ? selectedProduct.stockCount + parseInt(requestForm.quantity || 0)
                        : selectedProduct.stockCount - parseInt(requestForm.quantity || 0)
                      } units
                    </span>
                  </p>
                )}
              </div>

              {/* Reason */}
              <div>
                <label className="text-sm font-bold text-slate-700 mb-2 block">
                  Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={requestForm.reason}
                  onChange={(e) => setRequestForm({...requestForm, reason: e.target.value})}
                  className="w-full border-2 border-slate-300 p-3 rounded-xl text-sm outline-none focus:ring-2 ring-blue-500 focus:border-blue-500 resize-none"
                  placeholder="Explain why this stock update is needed (minimum 10 characters)..."
                  rows="3"
                  maxLength="200"
                />
                <p className="text-xs text-slate-500 mt-1">
                  {requestForm.reason.length}/200 characters
                </p>
              </div>

              {/* Submit Button */}
              <button
                onClick={handleSubmitRequest}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-4 rounded-xl font-bold text-base shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 min-h-[56px]"
              >
                <Check size={20}/> Submit Request
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Inventory;