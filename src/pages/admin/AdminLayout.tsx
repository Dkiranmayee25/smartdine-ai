import React, { useState } from 'react';
import {
  LayoutDashboard,
  Utensils,
  Users,
  CalendarCheck,
  Star,
  Settings,
  ShieldAlert,
  HardDrive,
  LogOut,
  ShieldCheck,
  ArrowLeft,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { AdminDashboard } from './AdminDashboard.js';
import { AdminRestaurants } from './AdminRestaurants.js';
import { AdminUsers } from './AdminUsers.js';
import { AdminReservations } from './AdminReservations.js';
import { AdminReviews } from './AdminReviews.js';
import { AdminSettings } from './AdminSettings.js';
import { AdminAuditLogs } from './AdminAuditLogs.js';
import { AdminSystemTools } from './AdminSystemTools.js';

interface AdminLayoutProps {
  onNavigateTab: (tab: string) => void;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ onNavigateTab }) => {
  const { user } = useAuth();
  const [activeAdminTab, setActiveAdminTab] = useState<string>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isCreateRestaurantOpen, setIsCreateRestaurantOpen] = useState(false);

  // Role Protection Guard
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full p-8 rounded-3xl bg-stone-900 border border-stone-800 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center border border-rose-500/20">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="font-serif text-2xl font-bold text-white">Administrator Access Required</h2>
          <p className="text-xs text-stone-400 leading-relaxed">
            You must be signed in with an active administrator account to access backend controls, logs, and system settings.
          </p>
          <button
            onClick={() => onNavigateTab('landing')}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition-colors cursor-pointer"
          >
            Return to SmartDine Home
          </button>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'restaurants', label: 'Restaurants', icon: Utensils },
    { id: 'users', label: 'Users & Roles', icon: Users },
    { id: 'reservations', label: 'Reservations', icon: CalendarCheck },
    { id: 'reviews', label: 'Reviews & Safety', icon: Star },
    { id: 'settings', label: 'App Settings', icon: Settings },
    { id: 'audit-logs', label: 'Audit Trail', icon: ShieldAlert },
    { id: 'system', label: 'Diagnostics & Benchmarks', icon: HardDrive }
  ];

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col md:flex-row">
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-stone-900/90 border-r border-stone-800 shrink-0">
        <div className="p-5 border-b border-stone-800 flex items-center space-x-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h1 className="font-serif font-bold text-sm text-white">SmartDine Admin</h1>
            <p className="text-[10px] text-stone-400 truncate max-w-[130px]">{user.email}</p>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeAdminTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveAdminTab(item.id)}
                className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 shadow-sm font-semibold'
                    : 'text-stone-300 hover:text-white hover:bg-stone-850 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-stone-800">
          <button
            onClick={() => onNavigateTab('discovery')}
            className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs text-stone-400 hover:text-white hover:bg-stone-850 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Discovery</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <div className="md:hidden p-4 bg-stone-900 border-b border-stone-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="w-5 h-5 text-amber-500" />
          <span className="font-serif font-bold text-sm text-white">SmartDine Admin</span>
        </div>
        <button
          onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          className="p-2 text-stone-300 hover:text-white rounded-lg"
        >
          {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileSidebarOpen && (
        <div className="md:hidden bg-stone-900 border-b border-stone-800 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeAdminTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveAdminTab(item.id);
                  setMobileSidebarOpen(false);
                }}
                className={`w-full flex items-center space-x-2 px-3 py-2 rounded-lg text-xs ${
                  isActive
                    ? 'bg-amber-500/20 text-amber-300 font-semibold'
                    : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => onNavigateTab('discovery')}
            className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-stone-400 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Discovery</span>
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {activeAdminTab === 'overview' && (
            <AdminDashboard
              onNavigateTab={(tab) => setActiveAdminTab(tab)}
              onOpenCreateRestaurant={() => {
                setActiveAdminTab('restaurants');
                setIsCreateRestaurantOpen(true);
              }}
            />
          )}

          {activeAdminTab === 'restaurants' && (
            <AdminRestaurants
              onOpenCreate={isCreateRestaurantOpen}
              onCloseCreate={() => setIsCreateRestaurantOpen(false)}
            />
          )}

          {activeAdminTab === 'users' && <AdminUsers />}

          {activeAdminTab === 'reservations' && <AdminReservations />}

          {activeAdminTab === 'reviews' && <AdminReviews />}

          {activeAdminTab === 'settings' && <AdminSettings />}

          {activeAdminTab === 'audit-logs' && <AdminAuditLogs />}

          {activeAdminTab === 'system' && <AdminSystemTools />}
        </div>
      </main>
    </div>
  );
};
