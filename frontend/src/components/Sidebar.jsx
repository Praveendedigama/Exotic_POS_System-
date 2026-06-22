import React from 'react';
import { LayoutDashboard, ShoppingCart, Package, History, Store } from 'lucide-react';

const Sidebar = ({ activeTab, setActiveTab, isSidebarOpen, setIsSidebarOpen, role }) => {
  const menuItems = [
    // Show Dashboard only for non-staff roles
    ...(role !== 'staff' ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
    { id: 'sales', label: 'Sales / POS', icon: ShoppingCart },
    { id: 'transactions', label: 'History', icon: History },
    { id: 'inventory', label: 'Inventory', icon: Package },
  ];

  return (
    <div
      className={`fixed inset-y-0 left-0 z-50 hidden w-64 flex-col bg-slate-900 p-5 text-white transition-transform duration-300 ease-in-out md:relative md:flex md:translate-x-0 ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="mb-10 flex items-center gap-3 px-1">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gradient shadow-float">
          <Store size={20} className="text-white" />
        </div>
        <h1 className="text-xl font-extrabold tracking-tight">
          Exotic <span className="text-brand-400">POS</span>
        </h1>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 space-y-1.5">
        {menuItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setIsSidebarOpen(false);
              }}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl p-3 font-semibold transition-all
                ${isActive
                  ? 'bg-brand-gradient text-white shadow-float'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <item.icon size={20} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto rounded-xl bg-slate-800/60 p-3 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Signed in as</p>
        <p className="text-sm font-bold capitalize text-slate-200">{role}</p>
      </div>
    </div>
  );
};

export default Sidebar;
