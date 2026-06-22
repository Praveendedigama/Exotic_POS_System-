import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import axios from 'axios';
import { RefreshCcw, Store } from 'lucide-react';
import { SignedIn, SignedOut, SignIn, UserButton, useUser, useAuth } from "@clerk/clerk-react";

import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import SalesPOS from './components/SalesPOS';
import TransactionHistory from './components/TransactionHistory';
import Inventory from './components/Inventory';
import { useToast } from './components/ui/Feedback';

// Dashboard is heavy (recharts) — code-split it so the initial bundle stays small
const Dashboard = lazy(() => import('./components/Dashboard'));

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const TAB_TITLES = {
  dashboard: 'Dashboard',
  sales: 'New Sale',
  transactions: 'History',
  inventory: 'Inventory',
};

const App = () => {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const toast = useToast();
  const interceptorRef = useRef(null);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [pendingDeletionsCount, setPendingDeletionsCount] = useState(0);

  const userRole = user?.publicMetadata?.role || 'staff';

  // Attach Clerk Bearer token to every outgoing axios request
  useEffect(() => {
    interceptorRef.current = axios.interceptors.request.use(async (config) => {
      try {
        const token = await getToken();
        if (token) config.headers.Authorization = `Bearer ${token}`;
      } catch {
        // Token fetch failed — request proceeds without auth (server will reject if needed)
      }
      return config;
    });
    return () => axios.interceptors.request.eject(interceptorRef.current);
  }, [getToken]);

  const fetchData = async () => {
    try {
      const [pRes, sRes] = await Promise.all([
        axios.get(`${API_URL}/products`),
        axios.get(`${API_URL}/sales?page=1&limit=100`),
      ]);
      setProducts(pRes.data);
      // Sales endpoint returns paginated shape { data, total, page, pages }
      setSales(Array.isArray(sRes.data) ? sRes.data : sRes.data.data || []);

      if (userRole === 'admin') {
        const [countRes, delRes] = await Promise.all([
          axios.get(`${API_URL}/stock-requests/count`),
          axios.get(`${API_URL}/deletion-requests/count`),
        ]);
        setPendingRequestsCount(countRes.data.count);
        setPendingDeletionsCount(delRes.data.count);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error(error?.response?.data?.error || 'Failed to load data. Check your connection.');
    }
    setLoading(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  useEffect(() => {
    if (isLoaded) {
      setLoading(true);
      fetchData();
    }
  }, [isLoaded]);

  useEffect(() => {
    if (isLoaded && user && userRole === 'staff' && activeTab === 'dashboard') {
      setActiveTab('sales');
    }
  }, [isLoaded, user, userRole]);

  if (!isLoaded) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-slate-50">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gradient shadow-float">
          <Store className="text-white" size={30} />
        </div>
        <div className="flex items-center gap-2 text-slate-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500" />
          <span className="text-sm font-semibold">Starting Exotic POS…</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <SignedOut>
        <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-900 p-5">
          <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl" />

          <div className="relative z-10 mb-8 flex flex-col items-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gradient shadow-float">
              <Store className="text-white" size={32} />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">Exotic POS</h1>
            <p className="mt-1 text-sm text-slate-400">Sign in to manage sales &amp; inventory</p>
          </div>

          <div className="relative z-10 flex w-full max-w-md justify-center">
            <SignIn />
          </div>
        </div>
      </SignedOut>

      <SignedIn>
        <div className="relative flex min-h-screen bg-slate-100 font-sans">
          <Sidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            isSidebarOpen={isSidebarOpen}
            setIsSidebarOpen={setIsSidebarOpen}
            role={userRole}
          />

          <div className="flex h-screen flex-1 flex-col overflow-hidden">
            <header className="safe-area-top sticky top-0 z-30 flex flex-shrink-0 items-center justify-between border-b border-slate-200/70 glass px-4 py-2.5 md:px-6 md:py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient shadow-soft md:hidden">
                  <Store className="text-white" size={18} />
                </div>
                <div className="leading-tight">
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-800 md:text-2xl">
                    {TAB_TITLES[activeTab] || activeTab}
                  </h2>
                  <p className="hidden text-xs text-slate-400 md:block">Welcome back, {user?.firstName || 'there'} 👋</p>
                </div>
              </div>

              <div className="flex items-center gap-2 md:gap-3">
                <button
                  onClick={handleRefresh}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-brand-600 shadow-soft ring-1 ring-slate-200 transition-all hover:bg-brand-50 active:scale-90"
                  aria-label="Refresh data"
                >
                  <RefreshCcw size={18} className={refreshing ? 'animate-spin' : ''} />
                </button>
                <div className="hidden text-right md:block">
                  <p className="text-sm font-bold text-slate-700">{user?.fullName}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">{userRole}</span>
                </div>
                <div className="rounded-full ring-2 ring-white shadow-soft">
                  <UserButton afterSignOutUrl="/" />
                </div>
              </div>
            </header>

            <div className="custom-scrollbar flex-1 overflow-y-auto p-3 pb-28 md:p-8 md:pb-8">
              {loading ? (
                <div className="space-y-3">
                  <div className="skeleton h-24 rounded-2xl" />
                  <div className="skeleton h-24 rounded-2xl" />
                  <div className="skeleton h-40 rounded-2xl" />
                </div>
              ) : (
                <>
                  {activeTab === 'dashboard' && userRole !== 'staff' && (
                    <Suspense fallback={
                      <div className="space-y-3">
                        <div className="skeleton h-24 rounded-2xl" />
                        <div className="skeleton h-40 rounded-2xl" />
                      </div>
                    }>
                      <Dashboard sales={sales} products={products} fetchData={fetchData} API_URL={API_URL} role={userRole} />
                    </Suspense>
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

          <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} role={userRole} pendingCount={pendingRequestsCount} />
        </div>
      </SignedIn>
    </>
  );
};

export default App;
