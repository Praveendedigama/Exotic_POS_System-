import React from 'react';
import { LayoutDashboard, ShoppingCart, Package, History } from 'lucide-react';

const BottomNav = ({ activeTab, setActiveTab, role, pendingCount = 0 }) => {
  const menuItems = [
    // Show Dashboard only for non-staff roles
    ...(role !== 'staff' ? [{ id: 'dashboard', label: 'Home', icon: LayoutDashboard, badge: pendingCount }] : []),
    { id: 'sales', label: 'Sell', icon: ShoppingCart },
    { id: 'transactions', label: 'History', icon: History },
    { id: 'inventory', label: 'Stock', icon: Package },
  ];

  return (
    <nav
      className="fixed inset-x-3 z-40 md:hidden"
      style={{ bottom: 'calc(0.625rem + env(safe-area-inset-bottom))' }}
    >
      <div className="flex items-center justify-between gap-1 rounded-3xl border border-white/60 glass p-1.5 shadow-sheet">
        {menuItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl transition-all duration-300 active:scale-95
                ${isActive ? 'bg-brand-gradient text-white shadow-float' : 'text-slate-500 hover:bg-white/60'}
              `}
            >
              <div className="relative">
                <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                {item.badge > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow ring-2 ring-white">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </div>
              {/* Label reveals only on the active tab — the expanding-pill pattern */}
              <span
                className={`overflow-hidden text-sm font-bold transition-all duration-300 ${
                  isActive ? 'max-w-[80px] opacity-100' : 'max-w-0 opacity-0'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
