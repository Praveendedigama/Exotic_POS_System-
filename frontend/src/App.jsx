import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCcw } from 'lucide-react';
import { SignedIn, SignedOut, SignIn, UserButton, useUser } from "@clerk/clerk-react";

// Components
import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import Dashboard from './components/Dashboard';
import SalesPOS from './components/SalesPOS';
import TransactionHistory from './components/TransactionHistory';
import Inventory from './components/Inventory';
//update
// Backend URL
// UPDATED URL CHECK - 02
// const API_URL = 'https://exotic-pos-backend.onrender.com/api';
const API_URL = 'http://localhost:5000/api';
// const API_URL = 'https://exoticpos.app/api';

const App = () => {
  const { user, isLoaded } = useUser();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [pendingDeletionsCount, setPendingDeletionsCount] = useState(0);

  const userRole = user?.publicMetadata?.role || 'staff';

  const fetchData = async () => {
    // setLoading(true); <-- මෙය අයින් කරන්න (Smooth Refresh සඳහා)
    try {
      const pRes = await axios.get(`${API_URL}/products`);
      const sRes = await axios.get(`${API_URL}/sales`);
      setProducts(pRes.data);
      setSales(sRes.data);
      
      // Fetch pending requests count for admin
      if (userRole === 'admin') {
        const countRes = await axios.get(`${API_URL}/stock-requests/count`);
        setPendingRequestsCount(countRes.data.count);
        
        const deletionCountRes = await axios.get(`${API_URL}/deletion-requests/count`);
        setPendingDeletionsCount(deletionCountRes.data.count);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (isLoaded) {
      fetchData();
    }
  }, [isLoaded]);

useEffect(() => {
    if (isLoaded && user && userRole === 'staff' && activeTab === 'dashboard') {
      setActiveTab('sales');
    }
  }, [isLoaded, user, userRole, activeTab]);

  // Loading Screen (System Startup Only)
  if (!isLoaded) return <div className="h-screen flex items-center justify-center text-blue-600 font-bold">System Loading...</div>;

  return (
    <>
      <SignedOut>
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-900 p-4">
          <div className="bg-white/10 backdrop-blur-lg p-8 rounded-2xl border border-white/20 w-full max-w-md text-center">
            <h1 className="text-3xl font-bold text-white mb-6">Exotic POS System 🛒</h1>
            <div className="flex justify-center"><SignIn /></div>
          </div>
        </div>
      </SignedOut>

      <SignedIn>
        <div className="flex min-h-screen bg-slate-50 font-sans relative">
          {/* Desktop Sidebar - Hidden on Mobile */}
          <Sidebar 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
            isSidebarOpen={isSidebarOpen} 
            setIsSidebarOpen={setIsSidebarOpen} 
            role={userRole} 
          />

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col h-screen overflow-hidden">
            {/* Compact Header */}
            <header className="flex justify-between items-center bg-white px-3 py-2 md:px-6 md:py-4 shadow-sm border-b border-gray-100 flex-shrink-0">
              <div className="flex items-center gap-2 md:gap-4">
                <h2 className="text-base md:text-2xl font-bold capitalize text-gray-800 truncate">
                  {activeTab}
                </h2>
                {/* Refresh Button - Minimum 44x44px touch target */}
                <button 
                  onClick={fetchData} 
                  className="p-3 bg-gray-50 hover:bg-blue-50 rounded-full text-blue-600 transition-all active:scale-95 min-w-[44px] min-h-[44px] flex items-center justify-center"
                  aria-label="Refresh data"
                >
                  <RefreshCcw size={20}/>
                </button>
              </div>
              
              <div className="flex items-center gap-2 md:gap-4">
                 <div className="text-right hidden md:block">
                    <p className="text-sm font-bold text-gray-700">{user?.fullName}</p>
                    <span className="text-[10px] bg-gray-100 px-2 py-0.5 rounded-full uppercase font-bold text-gray-600">{userRole}</span>
                 </div>
                 <UserButton afterSignOutUrl="/" />
              </div>
            </header>

            {/* Scrollable Content Area - Account for bottom nav on mobile */}
            <div className="flex-1 overflow-y-auto p-3 md:p-8 pb-20 md:pb-8">
              {loading ? (
                <div className="text-center py-20 text-gray-500">Updating...</div>
              ) : (
                <>
                  {activeTab === 'dashboard' && userRole !== 'staff' && (
                      <Dashboard sales={sales} products={products} fetchData={fetchData} API_URL={API_URL} role={userRole} />
                  )}
                  {activeTab === 'sales' && (
                      <SalesPOS products={products} fetchData={fetchData} API_URL={API_URL} />
                  )}
                  {activeTab === 'transactions' && (
                      <TransactionHistory sales={sales} fetchData={fetchData} API_URL={API_URL} role={userRole} />
                  )}
                  {activeTab === 'inventory' && (
                      <Inventory products={products} fetchData={fetchData} API_URL={API_URL} role={userRole} />
                  )}
                </>
              )}
            </div>
          </div>

          {/* Mobile Bottom Navigation */}
          <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} role={userRole} pendingCount={pendingRequestsCount} />
        </div>
      </SignedIn>
    </>
  );
};

export default App;