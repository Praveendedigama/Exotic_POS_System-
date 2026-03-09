import React from 'react';
import { LayoutDashboard, ShoppingCart, Package, History } from 'lucide-react';

const BottomNav = ({ activeTab, setActiveTab, role, pendingCount = 0 }) => {
  const menuItems = [
    // Staff නෙවෙයි නම් විතරක් Dashboard පෙන්නන්න
    ...(role !== 'staff' ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: pendingCount }] : []),
    { id: 'sales', label: 'Sales', icon: ShoppingCart },
    { id: 'transactions', label: 'History', icon: History },
    { id: 'inventory', label: 'Stock', icon: Package },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-2xl z-50 md:hidden safe-area-bottom">
      <div className="flex justify-around items-center h-16 px-2">
        {menuItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;
          
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center flex-1 h-full min-w-[44px] transition-all duration-200 active:scale-95 relative
                ${isActive ? 'text-blue-600' : 'text-gray-400'}
              `}
            >
              {/* Active Indicator Bar */}
              {isActive && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-1 bg-blue-600 rounded-b-full" />
              )}
              
              {/* Icon with Badge */}
              <div className="relative">
                <Icon 
                  size={24} 
                  className={`transition-all duration-200 ${isActive ? 'scale-110' : 'scale-100'}`}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                {/* Notification Badge */}
                {item.badge > 0 && (
                  <div className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold shadow-lg animate-pulse">
                    {item.badge > 9 ? '9+' : item.badge}
                  </div>
                )}
              </div>
              
              {/* Label */}
              <span className={`text-[11px] mt-1 font-medium transition-all duration-200
                ${isActive ? 'font-bold' : 'font-normal'}
              `}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default BottomNav;
